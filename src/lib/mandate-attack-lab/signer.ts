import {
  base64UrlDecode,
  base64UrlEncode,
  exportPublicJwk,
  MANDATE_OFFLINE_PROOF_VERSION,
  rootRequestDigest,
  type MandateOfflineProof,
  type MandateRootRequest,
} from "@sibylline-labs/mandate";
// ast-grep-ignore: no-testing-import -- software key mode lets visitors without a passkey run the lab against the real verifier
import { createSoftAuthenticator } from "@sibylline-labs/mandate/testing";

/** The page a root assertion must have been made on. The verifier refuses any other. */
export interface Pins {
  readonly rpId: string;
  readonly origin: string;
}

/** Whoever holds the root key. Keys stay in page memory. */
export interface Signer {
  readonly kind: "passkey" | "software";
  readonly pins: Pins;
  readonly signRoot: (request: MandateRootRequest) => Promise<MandateOfflineProof>;
}

/** An in-page key that stands in for a passkey. It proves the protocol, not hardware custody. */
export async function softwareSigner(pins: Pins): Promise<Signer> {
  const authenticator = await createSoftAuthenticator(pins);
  return { kind: "software", pins, signRoot: (request) => authenticator.signRootProof(request) };
}

const TIMEOUT_MS = 60_000;
const encode = (bytes: ArrayBuffer): string => base64UrlEncode(new Uint8Array(bytes));

// lift-candidate: browser-passkey-ceremony — enrol an ES256 passkey and sign a root request with it
/** Touch ID or a security key, with user verification required. */
export async function enrolPasskey(pins: Pins): Promise<Signer> {
  const created = await navigator.credentials.create({
    publicKey: {
      rp: { name: "Mandate Attack Lab", id: pins.rpId },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "Attack Lab", displayName: "Attack Lab" },
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      authenticatorSelection: { userVerification: "required", residentKey: "discouraged" },
      attestation: "none",
      timeout: TIMEOUT_MS,
    },
  });
  if (!(created instanceof PublicKeyCredential)) throw new Error("no passkey was created");
  const spki = (created.response as AuthenticatorAttestationResponse).getPublicKey();
  if (spki === null) throw new Error("the authenticator returned no public key");
  // ast-grep-ignore: no-hand-rolled-crypto -- the SDK takes a JWK and the browser returns SPKI
  const publicKey = await crypto.subtle.importKey("spki", spki, { name: "ECDSA", namedCurve: "P-256" }, true, ["verify"]);
  const public_key_jwk = await exportPublicJwk(publicKey);

  return {
    kind: "passkey",
    pins,
    signRoot: async (request) => {
      const challenge = base64UrlDecode(await rootRequestDigest(request))!;
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          rpId: pins.rpId,
          allowCredentials: [{ type: "public-key", id: created.rawId }],
          userVerification: "required",
          timeout: TIMEOUT_MS,
        },
      });
      if (!(assertion instanceof PublicKeyCredential)) throw new Error("the passkey signed nothing");
      const response = assertion.response as AuthenticatorAssertionResponse;
      return {
        version: MANDATE_OFFLINE_PROOF_VERSION,
        root: {
          request,
          public_key_jwk,
          webauthn: {
            rpId: pins.rpId,
            credentialId: encode(assertion.rawId),
            authenticatorData: encode(response.authenticatorData),
            clientDataJSON: encode(response.clientDataJSON),
            signature: encode(response.signature),
          },
        },
        links: [],
      };
    },
  };
}
