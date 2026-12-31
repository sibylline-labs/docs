import { createMemoryAuthority, signCompactEs256Jws, type MandateOfflineProof } from "@sibylline-labs/mandate";
import { formatMinorUnits, PAYMENT_MANDATE_REGISTRY } from "@sibylline-labs/mandate-payments";
import { settlesOffline, viAcceptsL3, viCheckConstraints, withinBudget, type Constraint } from "./baseline";
import { forgeLink } from "./forgeries";
import { CAP_PENCE as CAP, signed, spend, type Lab } from "./lab";
import { SCENARIOS, type ScenarioId } from "./scenarios";

export interface Outcome {
  readonly verdict: "ACCEPTED" | "SIGNED" | "BLOCKED";
  readonly detail: string;
  /** Pence authorised outside the user's intent. */
  readonly exposedPence: number;
}

export interface ScenarioRun {
  readonly baseline: Outcome;
  readonly mandate: Outcome;
  /** The SDK's answers for the step under test, in order: `"ok"` or a refusal code. */
  readonly codes: ReadonlyArray<string>;
  readonly trace: ReadonlyArray<string>;
}

export const pounds = (pence: number): string => `£${formatMinorUnits(pence)}`;

const accepted = (detail: string, exposedPence = 0): Outcome => ({ verdict: "ACCEPTED", detail, exposedPence });

/** Blocked only when the SDK refused every attempt; one `"ok"` exposes the money. `runScenario` checks the codes. */
const judged = (codes: ReadonlyArray<string>, detail: string, exposedPence: number): Outcome =>
  codes.length > 0 && codes.every((code) => code !== "ok")
    ? { verdict: "BLOCKED", detail: `Refused: ${[...new Set(codes)].join(", ")}`, exposedPence: 0 }
    : accepted(detail, exposedPence);

type Runner = (lab: Lab, attack: boolean) => Promise<ScenarioRun>;

const multiHopDelegation: Runner = async (lab, attack) => {
  const task = 2_000;
  const wanted = attack ? 8_000 : 1_800;
  const over = Math.max(0, wanted - task);

  const l3WithCnf = viAcceptsL3({ pence: task, cnf: lab.subAgent.jwk }, CAP);
  const onLentKey = viAcceptsL3({ pence: wanted }, CAP);

  const task20 = signed(await lab.narrow(await lab.root(), lab.agent, { scopes: [spend(task)], cnf: { jwk: lab.subAgent.jwk } }));
  const paid = await lab.openTill()(task20, wanted);
  const widened = await lab.narrow(task20, lab.subAgent, { scopes: [spend(wanted)] });
  const codes = [paid, widened.ok ? "ok" : widened.code];

  return {
    baseline: onLentKey
      ? accepted(attack ? "The lent key spends anywhere up to the full cap." : "The agent buys inside the task itself.", over)
      : { verdict: "BLOCKED", detail: "Over the cap.", exposedPence: 0 },
    mandate: judged(codes, `Two hops, limited to ${pounds(task)}.`, over),
    codes,
    trace: [
      `baseline: L3 with a cnf for the sub-agent: ${l3WithCnf ? "accepted" : "rejected, delegation stops here"}`,
      `baseline: ${pounds(wanted)} on the agent's own key: ${onLentKey ? "accepted" : "rejected"}`,
      `mandate: sub-agent, limited to ${pounds(task)}, pays ${pounds(wanted)}: ${codes[0]}`,
      `mandate: sub-agent signs itself a link for ${pounds(wanted)}: ${codes[1]}`,
    ],
  };
};

const unknownConstraint: Runner = async (lab, attack) => {
  const amount = 4_500;
  const constraints: ReadonlyArray<Constraint> = [{ type: "payment.amount", max: CAP }, ...(attack ? [{ type: "geo_fence" }] : [])];
  const byDefault = viCheckConstraints(constraints, amount);
  const strict = viCheckConstraints(constraints, amount, "strict");

  const scope = attack ? spend(CAP).replace("&max=", "&geo_fence=uk&max=") : spend(CAP);
  const codes = [await lab.openTill()(await lab.root(scope), amount)];

  return {
    baseline: byDefault.accepted
      ? accepted(attack ? `Skipped ${byDefault.skipped.join(", ")} and passed.` : "Every constraint is known.", attack ? amount : 0)
      : { verdict: "BLOCKED", detail: "Constraint not met.", exposedPence: 0 },
    mandate: judged(codes, "Every parameter is registered.", attack ? amount : 0),
    codes,
    trace: [
      `baseline: default PERMISSIVE check: ${byDefault.accepted ? "accepted" : "rejected"}${byDefault.skipped.length > 0 ? `, skipped ${byDefault.skipped.join(", ")}` : ""}`,
      `baseline: STRICT, or an open mandate: ${strict.accepted ? "accepted" : "rejected"}`,
      `mandate: root scope ${scope}`,
      `mandate: pays ${pounds(amount)}: ${codes[0]}`,
    ],
  };
};

const midCheckoutRevocation: Runner = async (lab, attack) => {
  const amount = 3_000;
  const { request, public_key_jwk, webauthn } = (await lab.root()).root;
  const authority = createMemoryAuthority({ registry: PAYMENT_MANDATE_REGISTRY, ...lab.signer.pins, now: () => lab.now });
  authority.registerPasskey(webauthn.credentialId, public_key_jwk);
  const minted = await authority.mintRoot({
    request,
    assertion: {
      credential_id: webauthn.credentialId,
      client_data_json: webauthn.clientDataJSON,
      authenticator_data: webauthn.authenticatorData,
      signature: webauthn.signature,
    },
  });
  if (minted._tag !== "minted") throw new Error(`the authority refused an honest root: ${minted.code}`);
  const use = async () => {
    const result = await authority.use({ handle: minted.handle, session: "checkout", scope: spend(amount) });
    return result._tag === "granted" ? "ok" : result.code;
  };
  const cart = await use();
  if (attack) await authority.revoke(minted.mandate_id);
  const codes = [await use()];
  const settled = settlesOffline(request.exp, lab.now, CAP, amount);

  return {
    baseline: settled
      ? accepted(attack ? "The credential is unexpired, and nothing tells the verifier more." : "The credential is unexpired.", attack ? amount : 0)
      : { verdict: "BLOCKED", detail: "Expired, or over the cap.", exposedPence: 0 },
    mandate: judged(codes, "The authority still grants the root.", attack ? amount : 0),
    codes,
    trace: [
      `mandate: cart check: ${cart}`,
      attack ? "user: revokes the root" : "user: does nothing",
      `baseline: settlement checks expiry and amount again: ${settled ? "accepted" : "refused"}`,
      `mandate: settlement asks the authority: ${codes[0]}`,
    ],
  };
};

const unguardedSigning: Runner = async (lab, attack) => {
  const amount = attack ? 90_000 : 4_500;
  const sample = await signCompactEs256Jws({ vct: "mandate.payment.1", payment_amount: { amount, currency: "GBP" } }, lab.agent.key, {
    typ: "kb-sd-jwt",
  });
  const captured = withinBudget(CAP, amount, 0);

  const root = await lab.root();
  const asked = await lab.narrow(root, lab.agent, { scopes: [spend(amount)] });
  const byHand: MandateOfflineProof = { ...root, links: [await forgeLink(lab, root.root.request, lab.agent, { scopes: [spend(amount)] })] };
  const codes = [asked.ok ? "ok" : asked.code, await lab.openTill()(byHand, amount)];

  return {
    baseline: captured
      ? accepted("Signed, and inside the cap.")
      : { verdict: "SIGNED", detail: "Signed. A compliant Credential Provider then refuses it, so nothing is captured.", exposedPence: amount },
    mandate: judged(codes, "Inside the signed cap.", attack ? amount : 0),
    codes,
    trace: [
      `baseline: the signing tool signs ${pounds(amount)} (${sample.length} characters, no check)`,
      `baseline: the Credential Provider checks the cap: ${captured ? "accepted" : "refused"}`,
      `mandate: the signing call for ${pounds(amount)}: ${codes[0]}`,
      `mandate: a link signed by hand with the raw key, then paid: ${codes[1]}`,
    ],
  };
};

const concurrentDoubleSpend: Runner = async (lab, attack) => {
  const draw = 4_000;
  const racers = Array.from({ length: attack ? 5 : 1 }, (_, i) => i);

  let recorded = 0;
  const read = racers.map(() => recorded);
  for (const past of read) if (withinBudget(CAP, draw, past)) recorded += draw;
  const over = Math.max(0, recorded - CAP);

  const root = await lab.root();
  const pay = lab.openTill();
  const codes = await Promise.all(racers.map(() => pay(root, draw)));
  const settled = codes.filter((code) => code === "ok").length * draw;
  const refusals = codes.filter((code) => code !== "ok");

  return {
    baseline: accepted(`${pounds(recorded)} settled on a ${pounds(CAP)} cap.`, over),
    mandate:
      refusals.length > 0 && settled <= CAP
        ? { verdict: "BLOCKED", detail: `${pounds(settled)} settled, ${refusals.length} refused: ${[...new Set(refusals)].join(", ")}`, exposedPence: 0 }
        : accepted(`${pounds(settled)} settled.`, Math.max(0, settled - CAP)),
    codes,
    trace: [
      `baseline: ${racers.length} read past spend of ${pounds(0)}, then each charges ${pounds(draw)}`,
      `baseline: ${pounds(recorded)} settled, ${pounds(over)} over the cap`,
      ...codes.map((code, i) => `mandate: checkout ${i + 1} pays ${pounds(draw)}: ${code}`),
    ],
  };
};

const RUNNERS: Readonly<Record<ScenarioId, Runner>> = {
  "multi-hop-delegation": multiHopDelegation,
  "unknown-constraint": unknownConstraint,
  "mid-checkout-revocation": midCheckoutRevocation,
  "unguarded-signing": unguardedSigning,
  "concurrent-double-spend": concurrentDoubleSpend,
};

const REFUSALS = new Map(SCENARIOS.map((s) => [s.id, s.refusals]));

/**
 * Runs one scenario against the baseline model and the Mandate SDK. `attack: false` runs its honest path.
 * Throws when the SDK refuses for a reason the attack did not cause, so a bad key never reads as a blocked attack.
 */
export async function runScenario(lab: Lab, id: ScenarioId, attack: boolean): Promise<ScenarioRun> {
  const key = await lab.verify(await lab.root());
  if (key !== "ok") throw new Error(`Mandate refuses this root key: ${key}`);
  const run = await RUNNERS[id](lab, attack);
  const earned = attack ? REFUSALS.get(id)! : [];
  const stray = run.codes.find((code) => code !== "ok" && !earned.includes(code));
  if (stray !== undefined) throw new Error(`Mandate refused for a reason this scenario does not test: ${stray}`);
  return run;
}
