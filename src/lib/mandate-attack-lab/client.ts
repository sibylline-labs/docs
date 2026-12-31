import { FORGERIES } from "./forgeries";
import { createLab, type Lab } from "./lab";
import { pounds, runScenario, type Outcome, type ScenarioRun } from "./run";
import { SCENARIOS, type ScenarioId } from "./scenarios";
import { enrolPasskey, softwareSigner, type Pins, type Signer } from "./signer";

const LABEL = { passkey: "PASSKEY", software: "SOFTWARE KEY" } as const;
type Tone = "ok" | "err" | "muted";

/** Wires the page. Keys, proofs and spend stay in this page's memory, and nothing is sent anywhere. */
export function mountAttackLab(root: HTMLElement): void {
  const pins: Pins = { rpId: location.hostname, origin: location.origin };
  const $ = <T extends HTMLElement = HTMLElement>(name: string, within: ParentNode = root) => within.querySelector<T>(`[data-lab="${name}"]`)!;
  const cards = new Map([...root.querySelectorAll<HTMLElement>("[data-scenario]")].map((card) => [card.dataset.scenario as ScenarioId, card]));
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("button[data-lab]")];
  const results = new Map<ScenarioId, { readonly attack: boolean; readonly run: ScenarioRun }>();
  let lab: Lab | undefined;

  const say = (name: string, text: string, tone: Tone = "muted") => {
    $(name).textContent = text;
    $(name).className = `status-msg ${tone === "muted" ? "muted" : `txt-${tone}`}`;
  };

  /** One action at a time: a second click would race two passkey prompts. */
  const act = (status: string, action: () => Promise<void>) => async () => {
    for (const b of buttons) b.disabled = true;
    try {
      await action();
    } catch (error) {
      say(status, `Stopped: ${error instanceof Error ? error.message : String(error)}`, "err");
    } finally {
      for (const b of buttons) b.disabled = false;
    }
  };

  const use = async (signer: Signer): Promise<Lab> => {
    lab = await createLab(signer);
    results.clear();
    for (const card of cards.values()) $("result", card).replaceChildren();
    clearForgeries();
    paintScore();
    $("key-badge").textContent = LABEL[signer.kind];
    $("key-badge").className = `pill ${signer.kind === "passkey" ? "pill-ok" : "pill-warn"}`;
    say(
      "key-status",
      signer.kind === "passkey"
        ? `Passkey enrolled for ${pins.rpId}. It asks once for each mandate you sign.`
        : "Software key in use. It shows the protocol and proves nothing about hardware custody.",
      signer.kind === "passkey" ? "ok" : "muted",
    );
    return lab;
  };
  const ready = async (): Promise<Lab> => lab ?? use(await softwareSigner(pins));

  const outcome = (title: string, { verdict, detail, exposedPence }: Outcome): HTMLElement => {
    const box = Object.assign(document.createElement("div"), { className: "outcome" });
    const pill = verdict === "BLOCKED" || exposedPence === 0 ? "pill-ok" : "pill-err";
    const lines: ReadonlyArray<readonly [string, string, string]> = [
      ["div", "label-cap", title],
      ["span", `pill ${pill}`, verdict],
      ["p", "small", detail],
      ...(exposedPence > 0 ? [["p", "small txt-err", `Outside the user's intent: ${pounds(exposedPence)}`] as const] : []),
    ];
    box.append(...lines.map(([tag, className, textContent]) => Object.assign(document.createElement(tag), { className, textContent })));
    return box;
  };

  const paintScore = () => {
    const attacks = [...results.values()].filter((r) => r.attack);
    if (attacks.length === 0) return say("score", "No attacks run yet.");
    const blocked = attacks.filter((r) => r.run.mandate.verdict === "BLOCKED").length;
    const exposed = attacks.reduce((sum, r) => sum + r.run.mandate.exposedPence, 0);
    say("score", `Mandate blocked ${blocked} of ${attacks.length} attacks, with ${pounds(exposed)} outside the user's intent.`, blocked === attacks.length ? "ok" : "err");
  };

  const runCard = async (id: ScenarioId) => {
    const card = cards.get(id)!;
    const attack = $<HTMLInputElement>("attack", card).checked;
    // A run that stops must not leave the last verdict on screen.
    results.delete(id);
    $("result", card).replaceChildren();
    paintScore();
    const active = await ready();
    const run = await runScenario(active, id, attack);
    results.set(id, { attack, run });
    const trace = Object.assign(document.createElement("pre"), { className: "trace", textContent: run.trace.join("\n") });
    const pair = Object.assign(document.createElement("div"), { className: "outcomes" });
    pair.append(outcome("Baseline model", run.baseline), outcome(`Mandate (${LABEL[active.signer.kind].toLowerCase()})`, run.mandate));
    $("result", card).replaceChildren(pair, trace);
    paintScore();
  };

  const paintForgery = (row: HTMLElement, text: string, tone: Tone) => {
    const pill = $("code", row);
    pill.textContent = text;
    pill.className = `pill pill-${tone}`;
  };

  const clearForgeries = () => {
    root.querySelectorAll<HTMLElement>("[data-forgery]").forEach((row) => paintForgery(row, "not run", "muted"));
    say("forgery-status", "Not run yet.");
  };

  const runForgeries = async () => {
    clearForgeries();
    const active = await ready();
    let refused = 0;
    for (const forgery of FORGERIES) {
      const { code } = await forgery.attempt(active);
      const held = code === forgery.expected;
      if (held) refused += 1;
      paintForgery(root.querySelector<HTMLElement>(`[data-forgery="${forgery.id}"]`)!, held ? code : `${code}, expected ${forgery.expected}`, held ? "ok" : "err");
    }
    say("forgery-status", `${refused} of ${FORGERIES.length} forgeries refused with the expected code.`, refused === FORGERIES.length ? "ok" : "err");
  };

  $("passkey").addEventListener("click", act("key-status", async () => {
    if (typeof PublicKeyCredential === "undefined") throw new Error("this browser offers no passkeys here. Use the software key.");
    await use(await enrolPasskey(pins));
  }));
  $("software").addEventListener("click", act("key-status", async () => void (await use(await softwareSigner(pins)))));
  $("run-all").addEventListener("click", act("score", async () => {
    for (const { id } of SCENARIOS) await runCard(id);
  }));
  $("run-forgeries").addEventListener("click", act("forgery-status", runForgeries));
  for (const [id, card] of cards) $("run", card).addEventListener("click", act("score", () => runCard(id)));
  for (const b of buttons) b.disabled = false;
}
