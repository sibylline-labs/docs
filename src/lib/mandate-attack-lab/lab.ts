import {
  attenuateOfflineProof,
  exportPublicJwk,
  generateP256KeyPair,
  verifyOfflineProof,
  type AttenuateOfflineResult,
  type AttenuateOfflineTerms,
  type MandateOfflineProof,
  type P256PublicJwk,
  type VerifyOfflineProofOptions,
} from "@sibylline-labs/mandate";
import { buildPaymentScope, createPaymentMandateGate, PAYMENT_MANDATE_REGISTRY } from "@sibylline-labs/mandate-payments";
import type { Signer } from "./signer";

export const CAP_PENCE = 10_000;
export const GROCER = "shop:grocer";
const LIFETIME_SECONDS = 3600;

export interface Agent {
  readonly key: CryptoKey;
  readonly jwk: P256PublicJwk;
}

/** Takes payments against one spend store. The answer is `"ok"` or the SDK's refusal code. */
export type Pay = (proof: MandateOfflineProof, pence: number) => Promise<string>;

export interface Lab {
  readonly signer: Signer;
  /** Epoch seconds at which the lab was set up. Every check reads this clock. */
  readonly now: number;
  readonly agent: Agent;
  readonly subAgent: Agent;
  readonly helper: Agent;
  /** The user's root over `scope`, held by `agent`. Signed on first use, so a passkey asks once per scope. */
  readonly root: (scope?: string) => Promise<MandateOfflineProof>;
  readonly options: VerifyOfflineProofOptions;
  readonly verify: (proof: MandateOfflineProof, overrides?: VerifyOfflineProofOptions) => Promise<string>;
  /** The SDK's signing call: it refuses to sign a link wider than its parent. */
  readonly narrow: (proof: MandateOfflineProof, holder: Agent, terms: AttenuateOfflineTerms) => Promise<AttenuateOfflineResult>;
  readonly openTill: () => Pay;
}

/** A spend of up to `pence` at the grocer. */
export const spend = (pence: number): string => buildPaymentScope({ maxCents: pence, currency: "GBP", merchant: GROCER });

async function createAgent(): Promise<Agent> {
  const pair = await generateP256KeyPair();
  return { key: pair.privateKey, jwk: await exportPublicJwk(pair.publicKey) };
}

export async function createLab(signer: Signer, now = Math.floor(Date.now() / 1000)): Promise<Lab> {
  const [agent, subAgent, helper] = await Promise.all([createAgent(), createAgent(), createAgent()]);
  const options = {
    registry: PAYMENT_MANDATE_REGISTRY,
    expectedRpId: signer.pins.rpId,
    expectedOrigin: signer.pins.origin,
    now,
  };
  const roots = new Map<string, Promise<MandateOfflineProof>>();

  const root = (scope = spend(CAP_PENCE)): Promise<MandateOfflineProof> => {
    const known = roots.get(scope);
    if (known !== undefined) return known;
    const signed = signer.signRoot({
      request_id: `lab-${roots.size + 1}`,
      iat: now,
      exp: now + LIFETIME_SECONDS,
      max_depth: 2,
      max_uses: 10,
      scopes: [scope],
      principal: { _tag: "member", member_id: "user" },
      cnf: { jwk: agent.jwk },
    });
    roots.set(scope, signed);
    // A dismissed passkey prompt must be askable again.
    signed.catch(() => roots.delete(scope));
    return signed;
  };

  return {
    signer,
    now,
    agent,
    subAgent,
    helper,
    root,
    options,
    verify: async (proof, overrides) => {
      const result = await verifyOfflineProof(proof, { ...options, ...overrides });
      return result.ok ? "ok" : result.code;
    },
    narrow: (proof, holder, terms) => attenuateOfflineProof(proof, holder.key, terms, options),
    openTill: () => {
      const gate = createPaymentMandateGate({ offline: options, now: () => now });
      return async (proof, pence) => {
        const result = await gate.authorize({
          rail: "crossmint",
          operation: "lab",
          amountCents: pence,
          currency: "GBP",
          merchant: GROCER,
          reserveSpend: true,
          credential: { kind: "offline", proof },
        });
        return result.ok ? "ok" : result.code;
      };
    },
  };
}

/** The proof from a signing call that must succeed for the lab to have anything to attack. */
export function signed(result: AttenuateOfflineResult): MandateOfflineProof {
  if (!result.ok) throw new Error(`Mandate refused an honest link: ${result.code}`);
  return result.proof;
}
