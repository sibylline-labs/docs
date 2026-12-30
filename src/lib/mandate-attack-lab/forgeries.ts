import {
  base64UrlDecode,
  base64UrlEncode,
  canonicalJson,
  MANDATE_LINK_JWS_TYP,
  sha256Base64Url,
  signCompactEs256Jws,
  type MandateOfflineLinkPayload,
  type MandateOfflineProof,
} from "@sibylline-labs/mandate";
import { signed, spend, type Agent, type Lab } from "./lab";

/** Signs a link with a real key and whatever terms the attacker likes, going around the SDK's signing call. */
export async function forgeLink(lab: Lab, parent: object, holder: Agent, terms: Partial<MandateOfflineLinkPayload>): Promise<string> {
  const payload = {
    parent_digest: await sha256Base64Url(canonicalJson(parent)),
    iat: lab.now,
    exp: lab.now + 600,
    max_depth: 1,
    max_uses: 1,
    scopes: [spend(5_000)],
    ...terms,
  };
  return signCompactEs256Jws(payload, holder.key, { typ: MANDATE_LINK_JWS_TYP });
}

export interface Attempt {
  /** The SDK's answer: `"ok"` or a refusal code. */
  readonly code: string;
  /** The forged proof, when the forgery is one. */
  readonly proof?: MandateOfflineProof;
}

export interface Forgery {
  readonly id: string;
  readonly title: string;
  /** The refusal code the SDK owes. */
  readonly expected: string;
  readonly attempt: (lab: Lab) => Promise<Attempt>;
}

const check = async (lab: Lab, proof: MandateOfflineProof): Promise<Attempt> => ({ code: await lab.verify(proof), proof });

const firstLink = (terms: Partial<MandateOfflineLinkPayload>) => async (lab: Lab): Promise<Attempt> => {
  const root = await lab.root();
  return check(lab, { ...root, links: [await forgeLink(lab, root.root.request, lab.agent, terms)] });
};

/** root, then a `pence` link for the sub-agent, then a link for the helper: as deep as the root allows. */
async function twoHops(lab: Lab, pence: number): Promise<MandateOfflineProof> {
  const one = signed(await lab.narrow(await lab.root(), lab.agent, { scopes: [spend(pence)], cnf: { jwk: lab.subAgent.jwk } }));
  return signed(await lab.narrow(one, lab.subAgent, { scopes: [spend(1_000)], cnf: { jwk: lab.helper.jwk } }));
}

export const FORGERIES: ReadonlyArray<Forgery> = [
  {
    id: "constraint-stripped",
    title: "Drop the merchant limit from a child link",
    expected: "widened",
    attempt: firstLink({ scopes: ["mandate:payments:spend?currency=GBP&max=5000"] }),
  },
  {
    id: "constraint-swapped",
    title: "Swap the grocer for a casino",
    expected: "widened",
    attempt: firstLink({ scopes: ["mandate:payments:spend?currency=GBP&max=5000&merchant=shop:casino"] }),
  },
  {
    id: "depth-repeated",
    title: "Claim the parent's depth again",
    expected: "widened",
    attempt: firstLink({ max_depth: 2 }),
  },
  {
    id: "chain-too-long",
    title: "Add a third link to a chain of two",
    expected: "depth_exceeded",
    attempt: async (lab) => {
      const chain = await twoHops(lab, 5_000);
      return check(lab, { ...chain, links: [...chain.links, await forgeLink(lab, {}, lab.helper, { max_depth: 0 })] });
    },
  },
  {
    id: "link-spliced",
    title: "Move a link onto a different chain",
    expected: "chain_link_broken",
    attempt: async (lab) => {
      const [from, onto] = [await twoHops(lab, 5_000), await twoHops(lab, 2_000)];
      return check(lab, { ...onto, links: [onto.links[0]!, from.links[1]!] });
    },
  },
  {
    id: "negative-cap",
    title: "Sign a link with a negative cap",
    expected: "scope_unregistered",
    attempt: firstLink({ scopes: ["mandate:payments:spend?currency=GBP&max=-5000&merchant=shop:grocer"] }),
  },
  {
    id: "negative-payment",
    title: "Pay a negative amount to refill the budget",
    expected: "invalid_structure",
    attempt: async (lab) => ({ code: await lab.openTill()(await lab.root(), -5_000) }),
  },
  {
    id: "other-origin",
    title: "Present this page's passkey assertion at another origin",
    expected: "origin_mismatch",
    attempt: async (lab) => ({ code: await lab.verify(await lab.root(), { expectedOrigin: "https://grocer-login.example" }) }),
  },
  {
    id: "malformed-der",
    title: "Append a byte to the passkey's DER signature",
    expected: "invalid_signature",
    attempt: async (lab) => {
      const proof = await lab.root();
      const signature = base64UrlEncode(Uint8Array.from([...base64UrlDecode(proof.root.webauthn.signature)!, 0]));
      return check(lab, { ...proof, root: { ...proof.root, webauthn: { ...proof.root.webauthn, signature } } });
    },
  },
];
