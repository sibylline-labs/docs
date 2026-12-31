// packages/core/src/core/encoding/canonical-json.ts
function canonicalJson(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => item === undefined ? "null" : canonicalJson(item));
    return `[${items.join(",")}]`;
  }
  const record = value;
  const entries = Object.keys(record).filter((key) => record[key] !== undefined).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
  return `{${entries.join(",")}}`;
}
// packages/core/src/core/encoding/base64url.ts
var textEncoder = new TextEncoder;
var textDecoder = new TextDecoder("utf-8", { fatal: true });
var BASE64URL_RE = /^[A-Za-z0-9_-]*$/;
function utf8Encode(text) {
  const encoded = textEncoder.encode(text);
  const out = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  out.set(encoded);
  return out;
}
function utf8Decode(bytes) {
  try {
    return textDecoder.decode(bytes);
  } catch {
    return null;
  }
}
function base64UrlEncode(bytes) {
  let binary = "";
  for (let i = 0;i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function base64UrlDecode(text) {
  if (!BASE64URL_RE.test(text) || text.length % 4 === 1)
    return null;
  if (text.length === 0)
    return new Uint8Array(new ArrayBuffer(0));
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - text.length % 4) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0;i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return base64UrlEncode(bytes) === text ? bytes : null;
  } catch {
    return null;
  }
}
function hexEncode(bytes) {
  let out = "";
  for (let i = 0;i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}
// packages/core/src/core/encoding/ulid.ts
var CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
var ULID_PATTERN_SOURCE = "[0-9A-HJKMNP-TV-Z]{26}";
var ULID_RE = new RegExp(`^${ULID_PATTERN_SOURCE}$`);
function createUlidFactory(nowMs = () => Date.now()) {
  return () => {
    let time = Math.max(0, Math.floor(nowMs()));
    let out = "";
    for (let i = 0;i < 10; i++) {
      out = CROCKFORD[time % 32] + out;
      time = Math.floor(time / 32);
    }
    const random = crypto.getRandomValues(new Uint8Array(16));
    for (let i = 0;i < 16; i++) {
      out += CROCKFORD[random[i] % 32];
    }
    return out;
  };
}
function generateUlid() {
  return createUlidFactory()();
}
// packages/core/src/core/errors/redact.ts
var MANDATE_HANDLE_PREFIX = "mnd_";
var MANDATE_CLAIM_TOKEN_PREFIX = "mct_";
function holdsMandateBearer(value) {
  const lower = value.toLowerCase();
  return lower.includes(MANDATE_HANDLE_PREFIX) || lower.includes(MANDATE_CLAIM_TOKEN_PREFIX);
}
// packages/core/src/core/crypto/hash.ts
async function sha256(input) {
  let bytes;
  if (typeof input === "string") {
    bytes = utf8Encode(input);
  } else {
    bytes = new Uint8Array(new ArrayBuffer(input.byteLength));
    bytes.set(input);
  }
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return new Uint8Array(digest);
}
async function sha256Base64Url(input) {
  return base64UrlEncode(await sha256(input));
}
async function sha256Hex(input) {
  return hexEncode(await sha256(input));
}
// packages/core/src/core/crypto/der.ts
var isAllZero = (bytes) => {
  for (let i = 0;i < bytes.length; i++) {
    if (bytes[i] !== 0)
      return false;
  }
  return true;
};
function readDerInteger(der, offset) {
  if (offset + 2 > der.length || der[offset] !== 2)
    return null;
  const len = der[offset + 1];
  if (len === 0 || (len & 128) !== 0)
    return null;
  const start = offset + 2;
  const end = start + len;
  if (end > der.length)
    return null;
  const raw = der.subarray(start, end);
  if ((raw[0] & 128) !== 0)
    return null;
  if (raw.length > 1 && raw[0] === 0 && (raw[1] & 128) === 0)
    return null;
  const trimmed = raw[0] === 0 ? raw.subarray(1) : raw;
  if (trimmed.length === 0 || trimmed.length > 32 || isAllZero(trimmed))
    return null;
  return { value: trimmed, nextOffset: end };
}
function parseDerSignature(sig) {
  if (sig.length < 8 || sig[0] !== 48)
    return null;
  const seqLen = sig[1];
  if ((seqLen & 128) !== 0 || 2 + seqLen !== sig.length)
    return null;
  const r = readDerInteger(sig, 2);
  if (r === null)
    return null;
  const s = readDerInteger(sig, r.nextOffset);
  if (s === null || s.nextOffset !== sig.length)
    return null;
  const out = new Uint8Array(new ArrayBuffer(64));
  out.set(r.value, 32 - r.value.length);
  out.set(s.value, 64 - s.value.length);
  return out;
}
function derToP1363(sig, options) {
  const parsed = parseDerSignature(sig);
  if (parsed !== null || options?.allowRawP1363 !== true || sig.length !== 64)
    return parsed;
  if (isAllZero(sig.subarray(0, 32)) || isAllZero(sig.subarray(32, 64)))
    return null;
  const copy = new Uint8Array(new ArrayBuffer(64));
  copy.set(sig);
  return copy;
}
function encodeDerInteger(limb) {
  let start = 0;
  while (start < limb.length - 1 && limb[start] === 0)
    start++;
  const trimmed = limb.subarray(start);
  const needsPad = (trimmed[0] & 128) !== 0;
  const out = new Uint8Array(2 + trimmed.length + (needsPad ? 1 : 0));
  out[0] = 2;
  out[1] = trimmed.length + (needsPad ? 1 : 0);
  if (needsPad) {
    out[2] = 0;
    out.set(trimmed, 3);
  } else {
    out.set(trimmed, 2);
  }
  return out;
}
function p1363ToDer(raw) {
  if (raw.length !== 64)
    return null;
  const r = raw.subarray(0, 32);
  const s = raw.subarray(32, 64);
  if (isAllZero(r) || isAllZero(s))
    return null;
  const rDer = encodeDerInteger(r);
  const sDer = encodeDerInteger(s);
  const out = new Uint8Array(new ArrayBuffer(2 + rDer.length + sDer.length));
  out[0] = 48;
  out[1] = rDer.length + sDer.length;
  out.set(rDer, 2);
  out.set(sDer, 2 + rDer.length);
  return out;
}
// packages/core/src/core/crypto/jwk.ts
var ECDSA_P256 = { name: "ECDSA", namedCurve: "P-256" };
var isRecord = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var is32ByteB64Url = (v) => {
  if (typeof v !== "string" || v.length !== 43)
    return false;
  const bytes = base64UrlDecode(v);
  return bytes !== null && bytes.length === 32;
};
function normalizeP256PublicJwk(raw) {
  if (!isRecord(raw))
    return null;
  if (raw.kty !== "EC" || raw.crv !== "P-256")
    return null;
  if ("d" in raw && raw.d !== undefined)
    return null;
  if (raw.alg !== undefined && raw.alg !== "ES256")
    return null;
  if (raw.use !== undefined && raw.use !== "sig")
    return null;
  if (raw.kid !== undefined && (typeof raw.kid !== "string" || raw.kid.length === 0 || raw.kid.length > 128)) {
    return null;
  }
  if (!is32ByteB64Url(raw.x) || !is32ByteB64Url(raw.y))
    return null;
  return {
    kty: "EC",
    crv: "P-256",
    x: raw.x,
    y: raw.y,
    ...raw.kid !== undefined ? { kid: raw.kid } : {},
    ...raw.alg !== undefined ? { alg: raw.alg } : {},
    ...raw.use !== undefined ? { use: raw.use } : {}
  };
}
function normalizeP256PrivateJwk(raw) {
  if (!isRecord(raw))
    return null;
  if (raw.kty !== "EC" || raw.crv !== "P-256")
    return null;
  if (!is32ByteB64Url(raw.x) || !is32ByteB64Url(raw.y) || !is32ByteB64Url(raw.d))
    return null;
  return {
    kty: "EC",
    crv: "P-256",
    x: raw.x,
    y: raw.y,
    d: raw.d,
    ...typeof raw.kid === "string" && raw.kid.length > 0 && raw.kid.length <= 128 ? { kid: raw.kid } : {}
  };
}
function isP256PublicJwk(raw) {
  return normalizeP256PublicJwk(raw) !== null;
}
async function importP256VerifyKey(raw) {
  const jwk = normalizeP256PublicJwk(raw);
  if (jwk === null)
    return null;
  try {
    return await crypto.subtle.importKey("jwk", { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, ECDSA_P256, false, ["verify"]);
  } catch {
    return null;
  }
}
async function importP256SignKey(raw) {
  const jwk = normalizeP256PrivateJwk(raw);
  if (jwk === null)
    return null;
  try {
    return await crypto.subtle.importKey("jwk", { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d }, ECDSA_P256, false, ["sign"]);
  } catch {
    return null;
  }
}
// packages/core/src/core/crypto/jws.ts
var DEFAULT_MAX_JWS_LENGTH = 8192;
var isRecord2 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseCompactJws(raw, maxLength = DEFAULT_MAX_JWS_LENGTH) {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > maxLength)
    return null;
  const parts = raw.split(".");
  if (parts.length !== 3)
    return null;
  const [headerSegment, payloadSegment, signatureSegment] = parts;
  if (!headerSegment || !payloadSegment || !signatureSegment)
    return null;
  const headerBytes = base64UrlDecode(headerSegment);
  const payloadBytes = base64UrlDecode(payloadSegment);
  const signature = base64UrlDecode(signatureSegment);
  if (headerBytes === null || payloadBytes === null || signature === null)
    return null;
  const headerText = utf8Decode(headerBytes);
  const payloadText = utf8Decode(payloadBytes);
  if (headerText === null || payloadText === null)
    return null;
  let header;
  let payload;
  try {
    header = JSON.parse(headerText);
    payload = JSON.parse(payloadText);
  } catch {
    return null;
  }
  if (!isRecord2(header) || !isRecord2(payload) || typeof header.alg !== "string")
    return null;
  if (header.crit !== undefined)
    return null;
  if (header.typ !== undefined && typeof header.typ !== "string")
    return null;
  if (header.kid !== undefined && typeof header.kid !== "string")
    return null;
  return {
    headerSegment,
    payloadSegment,
    signatureSegment,
    header,
    payload,
    signature
  };
}
async function signCompactEs256Jws(payload, privateKey, headerOptions) {
  const header = {
    alg: "ES256",
    ...headerOptions?.typ !== undefined ? { typ: headerOptions.typ } : {},
    ...headerOptions?.kid !== undefined ? { kid: headerOptions.kid } : {}
  };
  const headerSegment = base64UrlEncode(utf8Encode(canonicalJson(header)));
  const payloadSegment = base64UrlEncode(utf8Encode(canonicalJson(payload)));
  const signingInput = utf8Encode(`${headerSegment}.${payloadSegment}`);
  const sigBuffer = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, privateKey, signingInput);
  return `${headerSegment}.${payloadSegment}.${base64UrlEncode(new Uint8Array(sigBuffer))}`;
}
async function verifyCompactEs256Jws(rawJws, publicKeyOrJwk, options) {
  const parsed = parseCompactJws(rawJws, options?.maxLength ?? DEFAULT_MAX_JWS_LENGTH);
  if (parsed === null) {
    return { ok: false, code: "bad_jws", detail: "Malformed compact JWS" };
  }
  if (parsed.header.alg !== "ES256") {
    return { ok: false, code: "unsupported_alg", detail: `Expected alg=ES256, got ${JSON.stringify(parsed.header.alg)}` };
  }
  if (options?.expectedTyp !== undefined && parsed.header.typ !== options.expectedTyp) {
    return { ok: false, code: "unsupported_alg", detail: `Expected typ=${options.expectedTyp}, got ${JSON.stringify(parsed.header.typ)}` };
  }
  if (parsed.signature.length !== 64) {
    return { ok: false, code: "invalid_signature", detail: `ES256 JWS signature must be 64 bytes, got ${parsed.signature.length}` };
  }
  const key = typeof CryptoKey !== "undefined" && publicKeyOrJwk instanceof CryptoKey ? publicKeyOrJwk : await importP256VerifyKey(publicKeyOrJwk);
  if (key === null) {
    return { ok: false, code: "invalid_public_key", detail: "Invalid P-256 public key" };
  }
  const signingInput = utf8Encode(`${parsed.headerSegment}.${parsed.payloadSegment}`);
  try {
    const valid = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, parsed.signature, signingInput);
    if (!valid) {
      return { ok: false, code: "invalid_signature", detail: "ES256 JWS signature verification failed" };
    }
  } catch {
    return { ok: false, code: "invalid_signature", detail: "ES256 JWS signature verification error" };
  }
  return { ok: true, header: parsed.header, payload: parsed.payload };
}
// packages/core/src/core/crypto/webauthn.ts
var isRecord3 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var MAX_WEBAUTHN_FIELD_B64 = 8192;
async function verifyWebAuthnAssertion(assertion, publicKeyJwk, options) {
  if (assertion.clientDataJSON.length === 0 || assertion.clientDataJSON.length > MAX_WEBAUTHN_FIELD_B64 || assertion.authenticatorData.length === 0 || assertion.authenticatorData.length > MAX_WEBAUTHN_FIELD_B64 || assertion.signature.length === 0 || assertion.signature.length > MAX_WEBAUTHN_FIELD_B64) {
    return { ok: false, code: "invalid_structure", detail: "WebAuthn assertion field empty or exceeds 8192 bytes" };
  }
  const clientDataBytes = base64UrlDecode(assertion.clientDataJSON);
  if (clientDataBytes === null) {
    return { ok: false, code: "invalid_client_data", detail: "clientDataJSON is not valid base64url" };
  }
  const clientDataText = utf8Decode(clientDataBytes);
  if (clientDataText === null) {
    return { ok: false, code: "invalid_client_data", detail: "clientDataJSON is not valid UTF-8" };
  }
  let clientData;
  try {
    clientData = JSON.parse(clientDataText);
  } catch {
    return { ok: false, code: "invalid_client_data", detail: "clientDataJSON is not valid JSON" };
  }
  if (!isRecord3(clientData)) {
    return { ok: false, code: "invalid_client_data", detail: "clientDataJSON must be a JSON object" };
  }
  if (clientData.type !== "webauthn.get") {
    return { ok: false, code: "invalid_client_data_type", detail: `Expected type="webauthn.get", got ${JSON.stringify(clientData.type)}` };
  }
  if (clientData.challenge !== options.expectedChallenge) {
    return { ok: false, code: "challenge_mismatch", detail: "WebAuthn challenge does not match canonical root digest" };
  }
  if (typeof clientData.origin !== "string" || clientData.origin.length === 0) {
    return { ok: false, code: "invalid_client_data", detail: "clientDataJSON missing origin string" };
  }
  if (options.expectedOrigin !== undefined && clientData.origin !== options.expectedOrigin) {
    return { ok: false, code: "origin_mismatch", detail: `Expected origin=${options.expectedOrigin}, got ${clientData.origin}` };
  }
  const authData = base64UrlDecode(assertion.authenticatorData);
  if (authData === null || authData.length < 37) {
    return { ok: false, code: "invalid_authenticator_data", detail: "authenticatorData malformed or shorter than 37 bytes" };
  }
  const flags = authData[32];
  if ((flags & 1) === 0) {
    return { ok: false, code: "user_presence_required", detail: "WebAuthn UP (user presence) flag must be set" };
  }
  if ((flags & 4) === 0) {
    return { ok: false, code: "user_verification_required", detail: "WebAuthn UV (user verification) flag must be set" };
  }
  const rpIdHash = hexEncode(authData.subarray(0, 32));
  const rpToCheck = options.expectedRpId ?? assertion.rpId;
  if (rpToCheck !== undefined) {
    const expectedRpHash = hexEncode(await sha256(rpToCheck));
    if (rpIdHash !== expectedRpHash) {
      return { ok: false, code: "rp_id_mismatch", detail: `authenticatorData rpIdHash does not match rpId=${rpToCheck}` };
    }
  }
  const key = await importP256VerifyKey(publicKeyJwk);
  if (key === null) {
    return { ok: false, code: "invalid_public_key", detail: "Invalid P-256 public key JWK" };
  }
  const rawSig = base64UrlDecode(assertion.signature);
  if (rawSig === null) {
    return { ok: false, code: "invalid_signature", detail: "WebAuthn signature is not valid base64url" };
  }
  const sigP1363 = derToP1363(rawSig, { allowRawP1363: options.allowRawP1363 ?? false });
  if (sigP1363 === null) {
    return { ok: false, code: "invalid_signature", detail: "Signature is not a valid ASN.1 DER ECDSA P-256 signature" };
  }
  const clientDataHash = await sha256(clientDataBytes);
  const signedData = new Uint8Array(new ArrayBuffer(authData.length + clientDataHash.length));
  signedData.set(authData, 0);
  signedData.set(clientDataHash, authData.length);
  let verified;
  try {
    verified = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sigP1363, signedData);
  } catch {
    return { ok: false, code: "invalid_signature", detail: "WebAuthn ECDSA signature verification error" };
  }
  if (!verified) {
    return { ok: false, code: "invalid_signature", detail: "WebAuthn ECDSA P-256 signature verification failed" };
  }
  const view = new DataView(authData.buffer, authData.byteOffset + 33, 4);
  const signCount = view.getUint32(0, false);
  return { ok: true, origin: clientData.origin, rpIdHash, signCount, flags };
}
// packages/core/src/core/scope/grammar.ts
var MANDATE_SCOPE_SCHEME = "mandate";
var MANDATE_LEGACY_SCHEME = "sr:us:mandate";
var MANDATE_SCOPE_PREFIX = "mandate:";
var MANDATE_LEGACY_SCOPE_PREFIX = "sr:us:mandate:";
var MANDATE_SCOPE_MAX_LENGTH = 512;
var MANDATE_SCOPE_MAX_PARAMS = 16;
var MANDATE_MAX_SCOPES = 16;
var SEGMENT_RE = /^[a-z][a-z0-9_]*$/;
var ACTION_RE = /^[a-z][a-z0-9_]*(?:@[1-9][0-9]*)?$/;
var KEY_RE = /^[a-z][a-z0-9_]*$/;
var VALUE_RE = /^[A-Za-z0-9._:/,-]+$/;
var isScopeValue = (value) => VALUE_RE.test(value) && !holdsMandateBearer(value);
function parseScope(raw) {
  if (typeof raw !== "string" || raw.length > MANDATE_SCOPE_MAX_LENGTH)
    return null;
  let scheme;
  let rest;
  if (raw.startsWith(MANDATE_SCOPE_PREFIX)) {
    scheme = MANDATE_SCOPE_SCHEME;
    rest = raw.slice(MANDATE_SCOPE_PREFIX.length);
  } else if (raw.startsWith(MANDATE_LEGACY_SCOPE_PREFIX)) {
    scheme = MANDATE_LEGACY_SCHEME;
    rest = raw.slice(MANDATE_LEGACY_SCOPE_PREFIX.length);
  } else {
    return null;
  }
  const q = rest.indexOf("?");
  const verb = q === -1 ? rest : rest.slice(0, q);
  const query = q === -1 ? null : rest.slice(q + 1);
  const segments = verb.split(":");
  if (segments.length !== 2)
    return null;
  const [domain, action] = segments;
  if (!SEGMENT_RE.test(domain) || !ACTION_RE.test(action))
    return null;
  if (query === null)
    return { scheme, domain, action, params: [] };
  if (query.length === 0)
    return null;
  const pairs = query.split("&");
  if (pairs.length > MANDATE_SCOPE_MAX_PARAMS)
    return null;
  const params = [];
  const seen = new Set;
  for (const pair of pairs) {
    const eq = pair.indexOf("=");
    if (eq === -1)
      return null;
    const key = pair.slice(0, eq);
    const value = pair.slice(eq + 1);
    if (!KEY_RE.test(key) || !isScopeValue(value) || seen.has(key))
      return null;
    seen.add(key);
    params.push([key, value]);
  }
  params.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  return { scheme, domain, action, params };
}
function printScope(parts, schemeOverride) {
  const scheme = schemeOverride ?? parts.scheme ?? MANDATE_SCOPE_SCHEME;
  const prefix = `${scheme}:`;
  const verb = `${prefix}${parts.domain}:${parts.action}`;
  const sorted = [...parts.params].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const literal = sorted.length === 0 ? verb : `${verb}?${sorted.map(([k, v]) => `${k}=${v}`).join("&")}`;
  const reparsed = parseScope(literal);
  const same = reparsed !== null && reparsed.scheme === scheme && reparsed.domain === parts.domain && reparsed.action === parts.action && reparsed.params.length === sorted.length && reparsed.params.every(([k, v], i) => k === sorted[i][0] && v === sorted[i][1]);
  if (!same)
    throw new TypeError("printScope: parts do not form a valid Mandate scope");
  return literal;
}
function canonicalScope(raw, schemeOverride) {
  const parsed = parseScope(raw);
  return parsed === null ? null : printScope(parsed, schemeOverride ?? parsed.scheme);
}
function isCanonicalScope(raw) {
  return typeof raw === "string" && canonicalScope(raw) === raw;
}
// packages/core/src/core/scope/ref.ts
var LINEAR_RE = /^linear:(?:(initiative|project)\/([a-z0-9][a-z0-9._-]{0,127})|([A-Z][A-Z0-9]{0,15}-[1-9][0-9]{0,8}))$/;
var LINEAR_RANK = { item: 1, project: 2, initiative: 3 };
var GITHUB_SEG = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
var GITHUB_NUM = /^[1-9][0-9]{0,8}$/;
var HOST_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*(?::[0-9]{1,5})?$/;
var PATH_SEG_RE = /^[A-Za-z0-9._-]+$/;
var CUSTOM_RE = /^([a-z][a-z0-9_-]{0,31}):([A-Za-z0-9._:/-]+)$/;
function safeSegments(raw) {
  if (raw.length === 0 || raw.startsWith("/") || raw.endsWith("/"))
    return null;
  const parts = raw.split("/");
  for (const part of parts) {
    if (part.length === 0 || part === "." || part === ".." || !PATH_SEG_RE.test(part))
      return null;
  }
  return parts;
}
function parseGithubRef(literal, body) {
  const parts = safeSegments(body);
  if (parts === null)
    return null;
  if (parts.length === 1 && GITHUB_SEG.test(parts[0])) {
    return { literal, provider: "github", kind: "owner", id: parts[0], segments: parts };
  }
  if (parts.length === 2 && GITHUB_SEG.test(parts[0]) && GITHUB_SEG.test(parts[1])) {
    return { literal, provider: "github", kind: "repo", id: body, segments: parts };
  }
  if (parts.length === 4 && GITHUB_SEG.test(parts[0]) && GITHUB_SEG.test(parts[1]) && (parts[2] === "pull" && GITHUB_NUM.test(parts[3]) || parts[2] === "issues" && GITHUB_NUM.test(parts[3]) || parts[2] === "ref" && GITHUB_SEG.test(parts[3]))) {
    return { literal, provider: "github", kind: "resource", id: body, segments: parts };
  }
  return null;
}
function parseUrlRef(literal, body) {
  const slash = body.indexOf("/");
  const host = slash === -1 ? body : body.slice(0, slash);
  if (!HOST_RE.test(host))
    return null;
  if (slash === -1)
    return { literal, provider: "url", kind: "prefix", id: host, segments: [host] };
  const rest = safeSegments(body.slice(slash + 1));
  if (rest === null)
    return null;
  return { literal, provider: "url", kind: "prefix", id: body, segments: [host, ...rest] };
}
function parsePathRef(literal, body) {
  const parts = safeSegments(body);
  if (parts === null)
    return null;
  return { literal, provider: "path", kind: "prefix", id: body, segments: parts };
}
function parseRef(raw) {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 256 || holdsMandateBearer(raw))
    return null;
  if (raw.startsWith("linear:")) {
    const m = LINEAR_RE.exec(raw);
    if (m === null)
      return null;
    const [, container, slug, key] = m;
    if (key !== undefined)
      return { literal: raw, provider: "linear", kind: "item", id: key };
    return { literal: raw, provider: "linear", kind: container, id: slug };
  }
  if (raw.startsWith("github:"))
    return parseGithubRef(raw, raw.slice("github:".length));
  if (raw.startsWith("url:"))
    return parseUrlRef(raw, raw.slice("url:".length));
  if (raw.startsWith("path:"))
    return parsePathRef(raw, raw.slice("path:".length));
  const custom = CUSTOM_RE.exec(raw);
  if (custom === null)
    return null;
  const [, provider, id] = custom;
  if (id.split("/").some((seg) => seg === "." || seg === ".."))
    return null;
  return { literal: raw, provider, kind: "custom", id };
}
function segmentPrefixContains(parent, child) {
  if (parent.length > child.length)
    return false;
  for (let i = 0;i < parent.length; i++) {
    if (parent[i] !== child[i])
      return false;
  }
  return true;
}
function refContains(parent, child, oracle) {
  const p = parseRef(parent);
  const c = parseRef(child);
  if (p === null || c === null || p.provider !== c.provider)
    return false;
  if (p.literal === c.literal)
    return true;
  if (p.provider === "linear") {
    const pRank = LINEAR_RANK[p.kind];
    const cRank = LINEAR_RANK[c.kind];
    if (pRank < cRank)
      return false;
    if (p.kind === c.kind && p.kind !== "item")
      return false;
    return oracle?.(p, c) === true;
  }
  if (p.segments !== undefined && c.segments !== undefined) {
    if (segmentPrefixContains(p.segments, c.segments))
      return true;
  }
  return oracle?.(p, c) === true;
}

// packages/core/src/core/scope/registry.ts
var refRequired = { type: "ref", required: true };
var refOptional = { type: "ref", required: false };
var token = { type: "enum", required: true };
var optionalToken = { type: "enum", required: false };
var verb = (fields) => ({
  role_eligible: false,
  enforcement_locus: "server",
  move_grace: null,
  internal: false,
  defaults: {},
  ...fields
});
var localVerb = (fields) => verb({ enforcement_locus: "client_hook", internal: true, ...fields });
var TPM_V1 = ["gate:skip", "work:admin"];
var TPM_V2 = [...TPM_V1, "gate:waive_evidence"];
var TPM_V3 = [...TPM_V2, "gate:lower_impact"];
var CORE_MANDATE_REGISTRY = {
  "exec:run": verb({
    params: {
      argv_sha256: token,
      cmd: optionalToken,
      cwd: refOptional,
      env: optionalToken,
      work_ref: refOptional
    },
    role_eligible: true,
    template: "Execute pinned command {argv_sha256}"
  }),
  "tool:call": verb({
    params: {
      tool: token,
      resource: refOptional,
      max_amount: { type: "int", required: false, min: 0, max: Number.MAX_SAFE_INTEGER },
      window: { type: "timestamp", required: false },
      work_ref: refOptional
    },
    role_eligible: true,
    template: "Invoke tool {tool}"
  }),
  "http:request": verb({
    params: {
      target: refRequired,
      methods: { type: "set", required: false, values: ["DELETE", "GET", "HEAD", "PATCH", "POST", "PUT"] },
      window: { type: "timestamp", required: false }
    },
    template: "Send HTTP request to {target}"
  }),
  "file:write": verb({
    params: {
      path: refRequired,
      max_bytes: { type: "int", required: false, min: 0, max: Number.MAX_SAFE_INTEGER }
    },
    template: "Write files under {path}"
  }),
  "git:push": verb({
    params: {
      repo: refRequired,
      branch: optionalToken
    },
    enforcement_locus: "ci_ruleset",
    template: "Push commits to {repo}"
  }),
  "browser:act": localVerb({
    params: { origin: token, ops: { type: "level", required: true, values: ["read", "write"] }, work_ref: refOptional },
    role_eligible: true,
    template: "Let a browser agent {ops} on {origin}"
  })
};
var GOVERNANCE_MANDATE_REGISTRY = {
  "gate:skip": verb({
    params: { gate: token, work_ref: refRequired },
    role_eligible: true,
    template: "Skip the {gate} gate on {work_ref}"
  }),
  "gate:waive_evidence": verb({
    params: { requirement: token, work_ref: refRequired },
    role_eligible: true,
    template: "Waive the {requirement} evidence on {work_ref}"
  }),
  "gate:lower_impact": verb({
    params: { impact: { type: "enum", required: true, values: ["U0", "U1", "U2", "U3"] }, work_ref: refRequired },
    role_eligible: true,
    template: "Lower the user-impact class of {work_ref} to {impact}"
  }),
  "door:signoff": verb({
    params: { door: token, work_ref: refRequired },
    template: "Sign off the {door} one-way door on {work_ref}"
  }),
  "review:endorse": verb({
    params: { finding: token, work_ref: refRequired },
    template: "Endorse or refute review finding {finding} on {work_ref}"
  }),
  "work:admin": verb({
    params: { work_ref: refRequired },
    role_eligible: true,
    move_grace: 3600,
    template: "Do rote admin on {work_ref}"
  }),
  "signer:grant": verb({
    params: { kind: { type: "enum", required: true, values: ["owner", "admin", "auditor"] } },
    direct_root_only: true,
    template: "Grant {kind} signing rights"
  }),
  "registry:widen": verb({
    params: {
      role: token,
      version: { type: "int", required: true, min: 1, max: 1000 },
      apply_to_live: { type: "int", required: true, min: 0, max: 86400 }
    },
    direct_root_only: true,
    template: "Widen role {role} to version {version}, upgrading live mandates signed in the last {apply_to_live} seconds"
  }),
  "org:configure": verb({
    params: { surface: { type: "enum", required: true, values: ["gates", "mandate"] } },
    direct_root_only: true,
    template: "Change the {surface} org policy"
  }),
  "role:tpm": verb({
    params: { work_ref: refRequired },
    defaults: { exp_seconds: 86400, max_depth: 3 },
    role: { versions: { "1": TPM_V1, "2": TPM_V2, "3": TPM_V3 } },
    template: "Act as TPM (role version {version}) on {work_ref}"
  }),
  "surface:widen": localVerb({ params: { surface: token, work_ref: refRequired }, role_eligible: true, template: "Widen the {surface} surface on {work_ref}" }),
  "surface:lock": localVerb({ params: { surface: token, work_ref: refRequired }, role_eligible: true, template: "Lock the {surface} surface on {work_ref}" }),
  "surface:unlock": localVerb({ params: { surface: token, work_ref: refRequired }, role_eligible: true, template: "Unlock the {surface} surface on {work_ref}" }),
  "skill:edit": localVerb({ params: { skill: { type: "set", required: true } }, template: "Edit the skills {skill}" }),
  "doctrine:activate": localVerb({ params: { posture: token }, template: "Activate the {posture} doctrine posture" }),
  "merge:pr": verb({ params: { repo: token, pr: token }, enforcement_locus: "ci_ruleset", template: "Merge pull request {repo}#{pr}" }),
  "secret:use": localVerb({
    params: { key: token, env: token, sha256: token, recipe: optionalToken, argv_sha256: optionalToken },
    exactly_one_of: [["recipe", "argv_sha256"]],
    template: "Use secret {key} ({sha256}) in {env} without revealing it"
  }),
  "secret:read": verb({
    params: { key: token, env: token, sha256: token },
    direct_root_only: true,
    defaults: { exp_seconds: 900, max_depth: 0, max_uses: 1 },
    template: "Reveal secret {key} ({sha256}) in {env}"
  }),
  "secret:write": localVerb({ params: { key: token, env: token }, template: "Write secret {key} in {env}" }),
  "deploy:prod": verb({
    params: { service: token, window: { type: "timestamp", required: false } },
    enforcement_locus: "ci_ruleset",
    template: "Deploy {service} to production"
  }),
  "ruleset:edit": verb({ params: { repo: token }, enforcement_locus: "ci_ruleset", template: "Edit the {repo} rulesets" })
};
var MANDATE_REGISTRY = {
  ...CORE_MANDATE_REGISTRY,
  ...GOVERNANCE_MANDATE_REGISTRY
};
// packages/core/src/core/scope/narrows.ts
var INT_RE = /^(?:0|[1-9][0-9]{0,15})$/;
var ISO_DATE = String.raw`(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|02-(?:0[1-9]|1\d|2[0-8])))`;
var INSTANT = `${ISO_DATE}T(?:[01]\\d|2[0-3]):[0-5]\\d:[0-5]\\dZ`;
var INTERVAL_RE = new RegExp(`^(${INSTANT})/(${INSTANT})$`);
function parseInterval(value) {
  const m = INTERVAL_RE.exec(value);
  return m !== null && m[1] < m[2] ? [m[1], m[2]] : null;
}
function valueOk(spec, value) {
  switch (spec.type) {
    case "int": {
      if (!INT_RE.test(value))
        return false;
      const n = Number(value);
      return Number.isSafeInteger(n) && n >= spec.min && n <= spec.max;
    }
    case "timestamp":
      return parseInterval(value) !== null;
    case "set": {
      const items = value.split(",");
      return items.every((item, i) => item !== "" && (i === 0 || items[i - 1] < item) && (spec.values?.includes(item) ?? true));
    }
    case "ref":
    case "work_ref":
      return parseRef(value) !== null;
    case "enum":
      return spec.values?.includes(value) ?? true;
    case "level":
      return spec.values.includes(value);
  }
}
function within(spec, parent, child, oracle) {
  switch (spec.type) {
    case "int":
      return Number(child) <= Number(parent);
    case "timestamp": {
      const [ps, pe] = parseInterval(parent);
      const [cs, ce] = parseInterval(child);
      return cs >= ps && ce <= pe;
    }
    case "set": {
      const allowed = parent.split(",");
      return child.split(",").every((item) => allowed.includes(item));
    }
    case "ref":
    case "work_ref":
      return refContains(parent, child, oracle);
    case "enum":
      return child === parent;
    case "level":
      return spec.values.indexOf(child) <= spec.values.indexOf(parent);
  }
}
function decodeRegisteredScope(raw, registry = MANDATE_REGISTRY) {
  const parts = parseScope(raw);
  if (parts === null || canonicalScope(raw) !== raw)
    return null;
  const at = parts.action.indexOf("@");
  const verb = `${parts.domain}:${at === -1 ? parts.action : parts.action.slice(0, at)}`;
  const entry = Object.hasOwn(registry, verb) ? registry[verb] : undefined;
  if (entry === undefined)
    return null;
  const version = at === -1 ? null : Number(parts.action.slice(at + 1));
  if (entry.role ? version === null || !Object.hasOwn(entry.role.versions, String(version)) : version !== null) {
    return null;
  }
  const params = new Map(parts.params);
  for (const [key, value] of params) {
    const spec = Object.hasOwn(entry.params, key) ? entry.params[key] : undefined;
    if (spec === undefined || !valueOk(spec, value))
      return null;
  }
  for (const [key, spec] of Object.entries(entry.params)) {
    if (spec.required && !params.has(key))
      return null;
  }
  for (const group of entry.exactly_one_of ?? []) {
    if (group.filter((key) => params.has(key)).length !== 1)
      return null;
  }
  return { literal: raw, scheme: parts.scheme, verb, entry, version, params };
}
function oracleOf(ctx) {
  return ctx.refContains ?? ctx.workRefContains;
}
function covers(parent, child, oracle) {
  const role = parent.entry.role;
  if (role === undefined) {
    if (child.verb !== parent.verb)
      return false;
    return Object.entries(parent.entry.params).every(([key, spec]) => {
      const bound = parent.params.get(key);
      if (bound === undefined)
        return true;
      const value = child.params.get(key);
      return value !== undefined && within(spec, bound, value, oracle);
    });
  }
  const childRef = child.params.get("work_ref");
  if (childRef === undefined || !refContains(parent.params.get("work_ref"), childRef, oracle))
    return false;
  if (child.entry.role)
    return child.verb === parent.verb && child.version <= parent.version;
  return child.entry.role_eligible && role.versions[String(parent.version)].includes(child.verb);
}
function coveringScope(parentScopes, childScope, ctx = {}) {
  const child = decodeRegisteredScope(childScope, ctx.registry);
  if (child === null)
    return null;
  const oracle = oracleOf(ctx);
  let best = null;
  for (const raw of parentScopes) {
    const parent = decodeRegisteredScope(raw, ctx.registry);
    if (parent !== null && covers(parent, child, oracle) && (best === null || parent.literal < best)) {
      best = parent.literal;
    }
  }
  return best;
}
function narrows(parentScopes, childScope, ctx = {}) {
  return coveringScope(parentScopes, childScope, ctx) !== null;
}
function narrowsAll(parentScopes, childScopes, ctx = {}) {
  return childScopes.length > 0 && childScopes.every((scope) => narrows(parentScopes, scope, ctx));
}
function describeMandateScope(scope, ctx = {}) {
  const decoded = decodeRegisteredScope(scope, ctx.registry);
  if (decoded === null)
    return null;
  const named = new Set;
  const sentence = decoded.entry.template.replace(/\{([a-z][a-z0-9_]*)\}/g, (_, key) => {
    named.add(key);
    return key === "version" && decoded.entry.role ? String(decoded.version) : decoded.params.get(key) ?? "";
  });
  const rest = [...decoded.params].filter(([key]) => !named.has(key)).map(([key, value]) => `${key}=${value}`);
  return rest.length === 0 ? sentence : `${sentence} (${rest.join(", ")})`;
}
// packages/core/src/core/claims/types.ts
var MANDATE_MAX_DEPTH = 16;
var MANDATE_MAX_USES = 1e4;
function mandateChainDigest(digests) {
  return sha256Base64Url(canonicalJson(digests));
}
function canonicalRootRequestBytes(request) {
  return utf8Encode(canonicalJson(request));
}
function rootRequestDigest(request) {
  return sha256Base64Url(canonicalRootRequestBytes(request));
}
// packages/core/src/core/claims/closed.ts
function closedKeys(keys) {
  return new Set(Object.keys(keys));
}
function hasOnlyKeys(value, allowed) {
  return Object.keys(value).every((key) => allowed.has(key));
}
var PUBLIC_JWK_KEYS = closedKeys({
  kty: true,
  crv: true,
  x: true,
  y: true,
  kid: true,
  alg: true,
  use: true
});
var PROOF_JWS_HEADER_KEYS = new Set(["alg", "typ", "kid"]);

// packages/core/src/core/claims/validate.ts
var DIGEST_RE = /^[A-Za-z0-9_-]{43}$/;
var SESSION_RE = /^[A-Za-z0-9_:.-]{1,128}$/;
var MEMBER_RE = /^[A-Za-z0-9_:.-]{1,128}$/;
var MAX_NUMERIC_DATE = 253402300799;
var MEMBER_KEYS = closedKeys({ _tag: true, member_id: true });
var SESSION_KEYS = closedKeys({ _tag: true, session_id: true });
var CNF_KEYS = closedKeys({ jwk: true });
var ASSERTION_KEYS = closedKeys({
  credential_id: true,
  client_data_json: true,
  authenticator_data: true,
  signature: true,
  user_handle: true
});
var ROOT_REQUEST_KEYS = closedKeys({
  request_id: true,
  iat: true,
  exp: true,
  max_depth: true,
  max_uses: true,
  scopes: true,
  principal: true,
  cnf: true
});
var REQUEST_TERMS_KEYS = closedKeys({ exp: true, max_depth: true, max_uses: true, scopes: true });
var CHILD_TERMS_KEYS = closedKeys({
  exp: true,
  max_depth: true,
  max_uses: true,
  scopes: true,
  principal: true
});
var STAMP_KEYS = closedKeys({
  id: true,
  use_id: true,
  root_id: true,
  scope: true,
  chain_digest: true,
  attestation: true,
  _tag: true,
  used_at: true
});
var isRecord4 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isMandateDigest = (v) => typeof v === "string" && DIGEST_RE.test(v);
var isMandateSessionId = (v) => typeof v === "string" && SESSION_RE.test(v);
var isNumericDate = (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MAX_NUMERIC_DATE;
var isMaxDepth = (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= MANDATE_MAX_DEPTH;
var isMaxUses = (v) => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= MANDATE_MAX_USES;
function isMandateScopeList(v) {
  return Array.isArray(v) && v.length >= 1 && v.length <= MANDATE_MAX_SCOPES && v.every((item) => isCanonicalScope(item));
}
function isMandateMemberPrincipal(v) {
  return isRecord4(v) && hasOnlyKeys(v, MEMBER_KEYS) && v._tag === "member" && typeof v.member_id === "string" && MEMBER_RE.test(v.member_id);
}
function isMandatePrincipal(v) {
  if (isMandateMemberPrincipal(v))
    return true;
  return isRecord4(v) && hasOnlyKeys(v, SESSION_KEYS) && v._tag === "session" && isMandateSessionId(v.session_id);
}
function isMandateCnf(v) {
  return isRecord4(v) && hasOnlyKeys(v, CNF_KEYS) && isRecord4(v.jwk) && hasOnlyKeys(v.jwk, PUBLIC_JWK_KEYS) && isP256PublicJwk(v.jwk);
}
function isMandateRootRequest(v) {
  if (!isRecord4(v) || !hasOnlyKeys(v, ROOT_REQUEST_KEYS))
    return false;
  if (typeof v.request_id !== "string" || v.request_id.length === 0 || v.request_id.length > 128 || !isNumericDate(v.iat) || !isNumericDate(v.exp) || !isMaxDepth(v.max_depth) || !isMaxUses(v.max_uses) || !isMandateScopeList(v.scopes) || !isMandateMemberPrincipal(v.principal)) {
    return false;
  }
  if (v.cnf !== undefined && !isMandateCnf(v.cnf))
    return false;
  return true;
}
// packages/core/src/core/offline/types.ts
var MANDATE_OFFLINE_PROOF_VERSION = "mandate-proof@1";
var MANDATE_LEGACY_PROOF_VERSION = "mandate-offline-proof@1";
var MANDATE_LINK_JWS_TYP = "mandate-link+jws";
// packages/core/src/core/offline/keys.ts
var PROOF_KEYS = closedKeys({ version: true, root: true, links: true });
var ROOT_KEYS = closedKeys({ request: true, public_key_jwk: true, webauthn: true });
var OFFLINE_WEBAUTHN_KEYS = closedKeys({
  rpId: true,
  credentialId: true,
  authenticatorData: true,
  clientDataJSON: true,
  signature: true
});
var LINK_KEYS = closedKeys({
  parent_digest: true,
  iat: true,
  exp: true,
  max_depth: true,
  max_uses: true,
  scopes: true,
  cnf: true,
  principal: true
});
var ATTENUATE_TERMS_KEYS = closedKeys({
  scopes: true,
  exp: true,
  max_depth: true,
  max_uses: true,
  cnf: true,
  principal: true,
  iat: true
});
var BUNDLE_KEYS = closedKeys({ version: true, root: true, child_attestation: true });
var LEGACY_ROOT_KEYS = closedKeys({
  payload: true,
  statement_sha256: true,
  public_key_jwk: true,
  webauthn: true
});
var CHILD_KEYS = closedKeys({
  jws: true,
  public_key_jwk: true
});

// packages/core/src/core/offline/verify.ts
var isRecord5 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function parseLinkPayload(raw) {
  if (!hasOnlyKeys(raw, LINK_KEYS) || !isMandateDigest(raw.parent_digest) || !isNumericDate(raw.iat) || !isNumericDate(raw.exp) || !isMaxDepth(raw.max_depth) || !isMaxUses(raw.max_uses) || !isMandateScopeList(raw.scopes)) {
    return null;
  }
  if (raw.cnf !== undefined && !isMandateCnf(raw.cnf))
    return null;
  if (raw.principal !== undefined && !isMandatePrincipal(raw.principal))
    return null;
  return raw;
}
function hasDirectRootOnly(scopes, ctx) {
  const registry = ctx.registry ?? MANDATE_REGISTRY;
  for (const s of scopes) {
    const decoded = decodeRegisteredScope(s, registry);
    if (decoded?.entry.direct_root_only)
      return decoded.verb;
  }
  return null;
}
function allScopesRegistered(scopes, ctx) {
  const registry = ctx.registry ?? MANDATE_REGISTRY;
  for (const s of scopes) {
    if (decodeRegisteredScope(s, registry) === null)
      return s;
  }
  return null;
}
async function verifyOfflineProof(proof, options = {}) {
  const checks = [];
  const fail = (name, code, detail) => {
    checks.push({ name, ok: false, detail });
    return { ok: false, code, detail, checks };
  };
  const pass = (name, detail) => {
    checks.push({ name, ok: true, detail });
  };
  if (!isRecord5(proof) || proof.version !== MANDATE_OFFLINE_PROOF_VERSION) {
    return fail("format", "invalid_format", `Expected version "${MANDATE_OFFLINE_PROOF_VERSION}"`);
  }
  pass("format", MANDATE_OFFLINE_PROOF_VERSION);
  const root = proof.root;
  const linksRaw = proof.links;
  if (!isRecord5(root) || !Array.isArray(linksRaw)) {
    return fail("structure", "invalid_structure", "Missing root object or links array");
  }
  if (!hasOnlyKeys(proof, PROOF_KEYS) || !hasOnlyKeys(root, ROOT_KEYS)) {
    return fail("structure", "invalid_structure", "Undeclared key on the proof or root object");
  }
  if (!isMandateRootRequest(root.request)) {
    return fail("root.request", "invalid_structure", "Malformed or undeclared root.request claims");
  }
  if (root.request.iat > root.request.exp) {
    return fail("root.timestamps", "invalid_structure", "root.request.iat exceeds exp");
  }
  if (!isRecord5(root.webauthn)) {
    return fail("root.webauthn", "invalid_structure", "Missing root.webauthn assertion");
  }
  const wa = root.webauthn;
  if (!hasOnlyKeys(wa, OFFLINE_WEBAUTHN_KEYS) || typeof wa.credentialId !== "string" || typeof wa.authenticatorData !== "string" || typeof wa.clientDataJSON !== "string" || typeof wa.signature !== "string" || wa.rpId !== undefined && typeof wa.rpId !== "string") {
    return fail("root.webauthn", "invalid_structure", "Malformed or undeclared root.webauthn fields");
  }
  const rootJwk = root.public_key_jwk;
  if (isRecord5(rootJwk) && isP256PublicJwk(rootJwk) && !hasOnlyKeys(rootJwk, PUBLIC_JWK_KEYS)) {
    return fail("root.public_key_jwk", "invalid_structure", "Undeclared member on root.public_key_jwk");
  }
  const narrowsCtx = {
    registry: options.registry ?? MANDATE_REGISTRY,
    refContains: options.refContains ?? options.workRefContains
  };
  const badRootScope = allScopesRegistered(root.request.scopes, narrowsCtx);
  if (badRootScope !== null) {
    return fail("root.scopes", "scope_unregistered", `Unregistered or invalid root scope: ${badRootScope}`);
  }
  const directRootVerb = hasDirectRootOnly(root.request.scopes, narrowsCtx);
  if (directRootVerb !== null && (root.request.max_depth !== 0 || linksRaw.length !== 0)) {
    return fail("root.direct_root_only", "direct_root_only", `Verb ${directRootVerb} requires max_depth=0 and zero links`);
  }
  const rootDigest = await rootRequestDigest(root.request);
  const waResult = await verifyWebAuthnAssertion({
    authenticatorData: wa.authenticatorData,
    clientDataJSON: wa.clientDataJSON,
    signature: wa.signature,
    ...wa.rpId !== undefined ? { rpId: wa.rpId } : {}
  }, root.public_key_jwk, {
    expectedChallenge: rootDigest,
    ...options.expectedRpId !== undefined ? { expectedRpId: options.expectedRpId } : {},
    ...options.expectedOrigin !== undefined ? { expectedOrigin: options.expectedOrigin } : {},
    ...options.allowRawP1363 !== undefined ? { allowRawP1363: options.allowRawP1363 } : {}
  });
  if (!waResult.ok) {
    return fail("root.webauthn", waResult.code, waResult.detail);
  }
  pass("root.webauthn", `UP=1 UV=1 origin=${waResult.origin}`);
  if (linksRaw.length > root.request.max_depth) {
    return fail("chain.depth", "depth_exceeded", `Chain length ${linksRaw.length} exceeds root max_depth ${root.request.max_depth}`);
  }
  const digests = [rootDigest];
  const decodedLinks = [];
  let parent = {
    iat: root.request.iat,
    exp: root.request.exp,
    max_depth: root.request.max_depth,
    max_uses: root.request.max_uses,
    scopes: root.request.scopes,
    ...root.request.cnf !== undefined ? { cnf: root.request.cnf } : {},
    principal: root.request.principal
  };
  let parentDigest = rootDigest;
  for (let i = 0;i < linksRaw.length; i++) {
    const hop = `links[${i}]`;
    if (parent.max_depth === 0) {
      return fail(hop, "depth_exceeded", "Parent max_depth is 0 and cannot delegate further");
    }
    if (parent.cnf === undefined) {
      return fail(hop, "missing_cnf_jwk", "Parent hop does not bind a cnf.jwk delegation key");
    }
    const jwsResult = await verifyCompactEs256Jws(linksRaw[i], parent.cnf.jwk, { expectedTyp: MANDATE_LINK_JWS_TYP });
    if (!jwsResult.ok) {
      return fail(hop, jwsResult.code, jwsResult.detail);
    }
    const link = hasOnlyKeys(jwsResult.header, PROOF_JWS_HEADER_KEYS) ? parseLinkPayload(jwsResult.payload) : null;
    if (link === null || link.iat > link.exp) {
      return fail(hop, "invalid_structure", "Malformed or undeclared delegation link claims");
    }
    if (link.parent_digest !== parentDigest) {
      return fail(hop, "chain_link_broken", "Link parent_digest does not match parent canonical digest");
    }
    const badLinkScope = allScopesRegistered(link.scopes, narrowsCtx);
    if (badLinkScope !== null) {
      return fail(hop, "scope_unregistered", `Unregistered or invalid link scope: ${badLinkScope}`);
    }
    const directLinkVerb = hasDirectRootOnly(link.scopes, narrowsCtx);
    if (directLinkVerb !== null) {
      return fail(hop, "direct_root_only", `Direct-root-only verb ${directLinkVerb} cannot appear in a child link`);
    }
    if (link.max_depth >= parent.max_depth) {
      return fail(hop, "widened", `Link max_depth (${link.max_depth}) must be strictly less than parent (${parent.max_depth})`);
    }
    if (link.exp > parent.exp) {
      return fail(hop, "widened", `Link exp (${link.exp}) exceeds parent exp (${parent.exp})`);
    }
    if (link.max_uses > parent.max_uses) {
      return fail(hop, "widened", `Link max_uses (${link.max_uses}) exceeds parent max_uses (${parent.max_uses})`);
    }
    if (!narrowsAll(parent.scopes, link.scopes, narrowsCtx)) {
      return fail(hop, "widened", "Link scopes are not narrowed from parent scopes");
    }
    const linkDigest = await sha256Base64Url(canonicalJson(link));
    digests.push(linkDigest);
    decodedLinks.push(link);
    parent = link;
    parentDigest = linkDigest;
    pass(hop, `verified link ${i + 1}/${linksRaw.length} (max_depth=${link.max_depth})`);
  }
  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(now) || now >= root.request.exp || now >= parent.exp) {
    return fail("expiry", "expired", `Mandate expired at ${Math.min(root.request.exp, parent.exp)} (now=${now})`);
  }
  pass("expiry", `valid until ${parent.exp}`);
  let coveredBy = null;
  if (options.requiredScope !== undefined) {
    coveredBy = coveringScope(parent.scopes, options.requiredScope, narrowsCtx);
    if (coveredBy === null) {
      return fail("scope", "not_covered", "Leaf mandate scopes do not cover requested scope");
    }
    pass("scope", `covered by ${coveredBy}`);
  }
  const chainDigest = await mandateChainDigest(digests);
  return {
    ok: true,
    checks,
    rootDigest,
    chainDigest,
    depth: decodedLinks.length,
    root: root.request,
    links: decodedLinks,
    leaf: parent,
    coveredBy
  };
}
// packages/core/src/core/offline/attenuate.ts
async function attenuateOfflineProof(parentProof, parentPrivateKey, terms, options = {}) {
  if (!hasOnlyKeys({ ...terms }, ATTENUATE_TERMS_KEYS)) {
    return { ok: false, code: "invalid_structure", detail: "Undeclared key on the child terms" };
  }
  const verified = await verifyOfflineProof(parentProof, options);
  if (!verified.ok) {
    return { ok: false, code: verified.code, detail: verified.detail };
  }
  const leaf = verified.leaf;
  if (leaf.max_depth === 0) {
    return { ok: false, code: "depth_exceeded", detail: "Parent leaf has max_depth=0 and cannot delegate" };
  }
  if (leaf.cnf === undefined) {
    return { ok: false, code: "missing_cnf_jwk", detail: "Parent leaf binds no cnf.jwk delegation key" };
  }
  let signKey;
  if (typeof CryptoKey !== "undefined" && parentPrivateKey instanceof CryptoKey) {
    signKey = parentPrivateKey;
  } else {
    const normalized = normalizeP256PrivateJwk(parentPrivateKey);
    if (normalized === null) {
      return { ok: false, code: "invalid_public_key", detail: "Invalid P-256 private JWK" };
    }
    if (normalized.x !== leaf.cnf.jwk.x || normalized.y !== leaf.cnf.jwk.y) {
      return { ok: false, code: "invalid_signature", detail: "Private key does not match parent leaf cnf.jwk" };
    }
    const imported = await importP256SignKey(normalized);
    if (imported === null) {
      return { ok: false, code: "invalid_public_key", detail: "Could not import P-256 private JWK" };
    }
    signKey = imported;
  }
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const iat = terms.iat ?? now;
  const exp = terms.exp ?? leaf.exp;
  const maxDepth = terms.max_depth ?? leaf.max_depth - 1;
  const maxUses = terms.max_uses ?? leaf.max_uses;
  if (!isNumericDate(iat) || !isNumericDate(exp) || iat > exp) {
    return { ok: false, code: "invalid_structure", detail: "Invalid iat/exp timestamps" };
  }
  if (!isMaxDepth(maxDepth) || !isMaxUses(maxUses) || !isMandateScopeList(terms.scopes)) {
    return { ok: false, code: "invalid_structure", detail: "Invalid max_depth, max_uses, or scopes" };
  }
  if (terms.cnf !== undefined && !isMandateCnf(terms.cnf)) {
    return { ok: false, code: "invalid_public_key", detail: "Invalid child cnf.jwk" };
  }
  if (terms.principal !== undefined && !isMandatePrincipal(terms.principal)) {
    return { ok: false, code: "invalid_structure", detail: "Invalid child principal" };
  }
  const narrowsCtx = {
    registry: options.registry ?? MANDATE_REGISTRY,
    refContains: options.refContains ?? options.workRefContains
  };
  if (maxDepth >= leaf.max_depth || exp > leaf.exp || maxUses > leaf.max_uses || !narrowsAll(leaf.scopes, terms.scopes, narrowsCtx)) {
    return { ok: false, code: "widened", detail: "Child terms widen parent mandate" };
  }
  if (now >= exp) {
    return { ok: false, code: "expired", detail: "Child exp is already in the past" };
  }
  const parentObject = verified.links.length === 0 ? verified.root : verified.links[verified.links.length - 1];
  const parentDigest = await sha256Base64Url(canonicalJson(parentObject));
  const payload = {
    parent_digest: parentDigest,
    iat,
    exp,
    max_depth: maxDepth,
    max_uses: maxUses,
    scopes: terms.scopes,
    ...terms.cnf !== undefined ? { cnf: terms.cnf } : {},
    ...terms.principal !== undefined ? { principal: terms.principal } : {}
  };
  const linkJws = await signCompactEs256Jws(payload, signKey, {
    typ: MANDATE_LINK_JWS_TYP
  });
  const linkDigest = await sha256Base64Url(canonicalJson(payload));
  const nextProof = {
    version: parentProof.version,
    root: parentProof.root,
    links: [...parentProof.links, linkJws]
  };
  const selfCheck = await verifyOfflineProof(nextProof, options);
  if (!selfCheck.ok) {
    return { ok: false, code: selfCheck.code, detail: selfCheck.detail };
  }
  return { ok: true, proof: nextProof, linkJws, parentDigest, linkDigest };
}
// packages/core/src/core/offline/attestation.ts
var isRecord6 = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
async function verifyAttestationBundle(bundle, options = {}) {
  const checks = [];
  const fail = (name, code, detail) => {
    checks.push({ name, ok: false, detail });
    return { ok: false, code, detail, checks };
  };
  const pass = (name, detail) => {
    checks.push({ name, ok: true, detail });
  };
  if (!isRecord6(bundle) || bundle.version !== MANDATE_LEGACY_PROOF_VERSION) {
    return fail("format", "invalid_format", `Expected version "${MANDATE_LEGACY_PROOF_VERSION}"`);
  }
  pass("format", MANDATE_LEGACY_PROOF_VERSION);
  const root = bundle.root;
  if (!isRecord6(root) || !isRecord6(root.payload) || !isRecord6(root.webauthn) || !isRecord6(root.public_key_jwk)) {
    return fail("root.structure", "invalid_structure", "Missing root.payload, root.webauthn, or root.public_key_jwk");
  }
  if (!hasOnlyKeys(bundle, BUNDLE_KEYS) || !hasOnlyKeys(root, LEGACY_ROOT_KEYS) || !hasOnlyKeys(root.webauthn, OFFLINE_WEBAUTHN_KEYS) || isP256PublicJwk(root.public_key_jwk) && !hasOnlyKeys(root.public_key_jwk, PUBLIC_JWK_KEYS)) {
    return fail("root.structure", "invalid_structure", "Undeclared key on the bundle, root, or root.webauthn");
  }
  const computedHash = await sha256(canonicalJson(root.payload));
  const computedHex = hexEncode(computedHash);
  if (root.statement_sha256 !== computedHex) {
    return fail("root.statement_sha256", "digest_mismatch", `Mismatch: expected ${computedHex}`);
  }
  pass("root.statement_sha256", computedHex);
  const wa = root.webauthn;
  if (typeof wa.authenticatorData !== "string" || typeof wa.clientDataJSON !== "string" || typeof wa.signature !== "string" || wa.rpId !== undefined && typeof wa.rpId !== "string") {
    return fail("root.webauthn", "invalid_structure", "Malformed root.webauthn fields");
  }
  const waRes = await verifyWebAuthnAssertion({
    authenticatorData: wa.authenticatorData,
    clientDataJSON: wa.clientDataJSON,
    signature: wa.signature,
    ...wa.rpId !== undefined ? { rpId: wa.rpId } : {}
  }, root.public_key_jwk, {
    expectedChallenge: base64UrlEncode(computedHash),
    ...options.expectedRpId !== undefined ? { expectedRpId: options.expectedRpId } : {},
    ...options.expectedOrigin !== undefined ? { expectedOrigin: options.expectedOrigin } : {}
  });
  if (!waRes.ok) {
    return fail("root.webauthn", waRes.code, waRes.detail);
  }
  pass("root.webauthn", `UP=1 UV=1 origin=${waRes.origin}`);
  if (bundle.child_attestation !== undefined) {
    const child = bundle.child_attestation;
    if (!isRecord6(child) || typeof child.jws !== "string" || !isRecord6(child.public_key_jwk)) {
      return fail("child.structure", "invalid_structure", "Missing child_attestation.jws or public_key_jwk");
    }
    if (!hasOnlyKeys(child, CHILD_KEYS) || isP256PublicJwk(child.public_key_jwk) && !hasOnlyKeys(child.public_key_jwk, PUBLIC_JWK_KEYS)) {
      return fail("child.structure", "invalid_structure", "Undeclared key on child_attestation");
    }
    const jwsRes = await verifyCompactEs256Jws(child.jws, child.public_key_jwk);
    if (!jwsRes.ok) {
      return fail("child.jws", jwsRes.code, jwsRes.detail);
    }
    pass("child.jws", `Valid ES256 JWS (typ=${jwsRes.header.typ ?? "JWT"})`);
    const expectedRootDigest = await sha256Hex(canonicalJson(root));
    if (jwsRes.payload.parent_digest !== expectedRootDigest) {
      return fail("child.chain_link", "chain_link_broken", "Child parent_digest does not match canonical root digest");
    }
    if (jwsRes.payload.statement_sha256 !== computedHex) {
      return fail("child.statement_sha256", "digest_mismatch", "Child statement_sha256 does not match root");
    }
    pass("child.chain_link", `Chained to root ${expectedRootDigest.slice(0, 16)}…`);
    return { ok: true, checks, rootPayload: root.payload, childPayload: jwsRes.payload };
  }
  return { ok: true, checks, rootPayload: root.payload, childPayload: null };
}
// packages/core/src/core/http/replay.ts
var DEFAULT_MAX_ENTRIES = 1e4;
function createMemoryReplayStore(options = {}) {
  const maxEntries = options.maxEntries !== undefined && Number.isSafeInteger(options.maxEntries) && options.maxEntries > 0 ? options.maxEntries : DEFAULT_MAX_ENTRIES;
  const entries = new Map;
  const pruneExpired = (now) => {
    for (const [key, exp] of entries) {
      if (exp <= now)
        entries.delete(key);
    }
  };
  return {
    get size() {
      return entries.size;
    },
    clear() {
      entries.clear();
    },
    consume(jti, expiresAt, nowOverride) {
      if (typeof jti !== "string" || jti.length === 0 || !Number.isFinite(expiresAt)) {
        return false;
      }
      const now = nowOverride ?? options.now?.() ?? Math.floor(Date.now() / 1000);
      if (!Number.isFinite(now))
        return false;
      const existing = entries.get(jti);
      if (existing !== undefined) {
        if (existing > now)
          return false;
        entries.delete(jti);
      }
      if (entries.size >= maxEntries) {
        pruneExpired(now);
      }
      if (entries.size >= maxEntries) {
        return false;
      }
      entries.set(jti, expiresAt);
      return true;
    }
  };
}
// packages/core/src/core/http/types.ts
var MANDATE_PROOF_HEADER = "X-Mandate-Proof";
var MANDATE_POP_HEADER = "X-Mandate-Pop";
var MANDATE_POP_JWS_TYP = "mandate-pop+jws";
var MANDATE_POP_VERSION = 1;
var DEFAULT_MAX_POP_AGE_SECONDS = 60;
var DEFAULT_MAX_CLOCK_SKEW_SECONDS = 30;
var DEFAULT_MAX_PROOF_HEADER_BYTES = 32768;
var DEFAULT_MAX_POP_HEADER_BYTES = 4096;

// packages/core/src/core/http/sign.ts
var METHOD_RE = /^[A-Za-z]{2,16}$/;
function normalizeHttpRequest(input) {
  if (typeof input !== "object" || input === null)
    return null;
  if (typeof input.method !== "string" || !METHOD_RE.test(input.method.trim()))
    return null;
  if (typeof input.url !== "string" || input.url.length === 0 || input.url.length > 8192)
    return null;
  let parsed;
  try {
    parsed = new URL(input.url);
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
    return null;
  if (parsed.username !== "" || parsed.password !== "")
    return null;
  const query = parsed.search.startsWith("?") ? parsed.search.slice(1) : "";
  return {
    method: input.method.trim().toUpperCase(),
    origin: parsed.origin,
    host: parsed.host,
    path: parsed.pathname,
    query
  };
}
function readHttpHeader(headers, name) {
  if (headers === undefined)
    return;
  if (typeof Headers !== "undefined" && headers instanceof Headers) {
    return headers.get(name) ?? undefined;
  }
  const lower = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() !== lower || v === undefined)
      continue;
    return typeof v === "string" ? v : v[0];
  }
  return;
}
function toBodyBytes(body) {
  if (body === undefined || body === null)
    return;
  if (typeof body === "string")
    return utf8Encode(body);
  if (body instanceof ArrayBuffer) {
    const out = new Uint8Array(new ArrayBuffer(body.byteLength));
    out.set(new Uint8Array(body));
    return out;
  }
  const out = new Uint8Array(new ArrayBuffer(body.byteLength));
  out.set(body);
  return out;
}
function isFetchRequest(input) {
  return typeof Request !== "undefined" && input instanceof Request;
}
async function readHttpBodyBytes(input, bodyOverride) {
  if (bodyOverride !== undefined)
    return toBodyBytes(bodyOverride);
  if (isFetchRequest(input)) {
    if (input.body === null)
      return;
    const buf = await input.clone().arrayBuffer();
    return new Uint8Array(buf);
  }
  return toBodyBytes(input.body);
}
function defaultHttpScopeMapper(ctx) {
  const normPath = ctx.path === "/" ? "" : ctx.path.replace(/\/+$/, "");
  return canonicalScope(`mandate:http:request?methods=${ctx.method}&target=url:${ctx.host}${normPath}`);
}
function encodeProofHeader(proof) {
  return base64UrlEncode(utf8Encode(canonicalJson(proof)));
}
function decodeProofHeader(raw, maxBytes) {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > maxBytes)
    return null;
  let jsonText;
  if (trimmed.startsWith("{")) {
    jsonText = trimmed;
  } else {
    const bytes = base64UrlDecode(trimmed);
    if (bytes === null || bytes.byteLength > maxBytes)
      return null;
    const decoded = utf8Decode(bytes);
    if (decoded === null || !decoded.trimStart().startsWith("{"))
      return null;
    jsonText = decoded;
  }
  try {
    return JSON.parse(jsonText);
  } catch {
    return null;
  }
}
async function computeProofChainDigest(proof) {
  const digests = [await rootRequestDigest(proof.root.request)];
  for (const rawLink of proof.links) {
    const parsed = parseCompactJws(rawLink);
    if (parsed === null) {
      throw new TypeError("signHttpRequest: proof contains a malformed delegation link JWS");
    }
    digests.push(await sha256Base64Url(canonicalJson(parsed.payload)));
  }
  return mandateChainDigest(digests);
}
async function signHttpRequest(request, proof, leafPrivateKey, options = {}) {
  const normalized = normalizeHttpRequest(request);
  if (normalized === null) {
    throw new TypeError("signHttpRequest: invalid HTTP request method or URL");
  }
  let signKey;
  if (typeof CryptoKey !== "undefined" && leafPrivateKey instanceof CryptoKey) {
    signKey = leafPrivateKey;
  } else {
    const imported = await importP256SignKey(leafPrivateKey);
    if (imported === null) {
      throw new TypeError("signHttpRequest: invalid P-256 leaf private JWK");
    }
    signKey = imported;
  }
  const bodyBytes = await readHttpBodyBytes(request, options.body);
  const bodySha256 = bodyBytes !== undefined && (bodyBytes.byteLength > 0 || options.includeEmptyBodyHash === true) ? await sha256Base64Url(bodyBytes) : undefined;
  const chainDigest = options.chainDigest ?? await computeProofChainDigest(proof);
  const iat = options.iat ?? Math.floor(Date.now() / 1000);
  const jti = options.jti ?? generateUlid();
  const payload = {
    v: MANDATE_POP_VERSION,
    method: normalized.method,
    origin: normalized.origin,
    path: normalized.path,
    query: normalized.query,
    ...bodySha256 !== undefined ? { body_sha256: bodySha256 } : {},
    iat,
    jti,
    chain_digest: chainDigest
  };
  const pop = await signCompactEs256Jws(payload, signKey, {
    typ: MANDATE_POP_JWS_TYP
  });
  const proofHeader = options.encodeProofHeader === false ? canonicalJson(proof) : encodeProofHeader(proof);
  return {
    pop,
    proofHeader,
    headers: {
      [MANDATE_PROOF_HEADER]: proofHeader,
      [MANDATE_POP_HEADER]: pop
    },
    payload,
    chainDigest
  };
}
// packages/core/src/core/http/verify.ts
var METHOD_RE2 = /^[A-Z]{2,16}$/;
var JTI_RE = /^[A-Za-z0-9._:-]{1,128}$/;
var ALLOWED_POP_KEYS = closedKeys({
  v: true,
  method: true,
  origin: true,
  path: true,
  query: true,
  body_sha256: true,
  iat: true,
  jti: true,
  chain_digest: true
});
function parsePopPayload(raw) {
  if (!hasOnlyKeys(raw, ALLOWED_POP_KEYS))
    return null;
  if (raw.v !== MANDATE_POP_VERSION)
    return null;
  if (typeof raw.method !== "string" || !METHOD_RE2.test(raw.method))
    return null;
  if (typeof raw.origin !== "string" || raw.origin.length === 0 || raw.origin.length > 512)
    return null;
  if (typeof raw.path !== "string" || !raw.path.startsWith("/") || raw.path.length > 2048)
    return null;
  if (typeof raw.query !== "string" || raw.query.length > 4096)
    return null;
  if (raw.body_sha256 !== undefined && !isMandateDigest(raw.body_sha256))
    return null;
  if (!isNumericDate(raw.iat))
    return null;
  if (typeof raw.jti !== "string" || !JTI_RE.test(raw.jti) || holdsMandateBearer(raw.jti))
    return null;
  if (!isMandateDigest(raw.chain_digest))
    return null;
  return raw;
}
function resolveProofInput(request, options) {
  if (options.proof !== undefined) {
    if (typeof options.proof === "string") {
      return {
        present: options.proof.trim().length > 0,
        value: decodeProofHeader(options.proof, options.maxProofHeaderBytes ?? DEFAULT_MAX_PROOF_HEADER_BYTES)
      };
    }
    return { present: true, value: options.proof };
  }
  const rawHeader = readHttpHeader(request.headers, MANDATE_PROOF_HEADER);
  if (rawHeader === undefined || rawHeader.trim().length === 0) {
    return { present: false, value: null };
  }
  return {
    present: true,
    value: decodeProofHeader(rawHeader, options.maxProofHeaderBytes ?? DEFAULT_MAX_PROOF_HEADER_BYTES)
  };
}
async function verifyHttpRequest(request, options = {}) {
  const checks = [];
  const fail = (name, code, detail) => {
    checks.push({ name, ok: false, detail });
    return { ok: false, code, detail, checks };
  };
  const pass = (name, detail) => {
    checks.push({ name, ok: true, detail });
  };
  const norm = normalizeHttpRequest(request);
  if (norm === null) {
    return fail("http.request", "invalid_http_request", "Malformed HTTP request method or URL");
  }
  pass("http.request", `${norm.method} ${norm.origin}${norm.path}`);
  const proofInput = resolveProofInput(request, options);
  if (!proofInput.present) {
    return fail("http.proof_header", "missing_proof", `Missing ${MANDATE_PROOF_HEADER} header`);
  }
  if (proofInput.value === null) {
    return fail("http.proof_header", "invalid_format", `Malformed or oversized ${MANDATE_PROOF_HEADER} header`);
  }
  const maxPopBytes = options.maxPopHeaderBytes ?? DEFAULT_MAX_POP_HEADER_BYTES;
  const rawPop = options.pop ?? readHttpHeader(request.headers, MANDATE_POP_HEADER);
  if (typeof rawPop !== "string" || rawPop.trim().length === 0) {
    return fail("http.pop_header", "missing_pop", `Missing ${MANDATE_POP_HEADER} header`);
  }
  if (rawPop.length > maxPopBytes) {
    return fail("http.pop_header", "invalid_pop", `${MANDATE_POP_HEADER} exceeds ${maxPopBytes} bytes`);
  }
  pass("http.headers", `${MANDATE_PROOF_HEADER} + ${MANDATE_POP_HEADER} present`);
  const now = options.now ?? Math.floor(Date.now() / 1000);
  const narrowsCtx = {
    registry: options.registry ?? MANDATE_REGISTRY,
    refContains: options.refContains ?? options.workRefContains
  };
  const verified = await verifyOfflineProof(proofInput.value, {
    ...narrowsCtx,
    now,
    ...options.expectedRpId !== undefined ? { expectedRpId: options.expectedRpId } : {},
    ...options.expectedWebAuthnOrigin !== undefined ? { expectedOrigin: options.expectedWebAuthnOrigin } : {},
    ...options.allowRawP1363 !== undefined ? { allowRawP1363: options.allowRawP1363 } : {}
  });
  checks.push(...verified.checks);
  if (!verified.ok) {
    return { ok: false, code: verified.code, detail: verified.detail, checks };
  }
  if (verified.leaf.cnf === undefined) {
    return fail("pop.cnf", "missing_cnf_jwk", "Leaf mandate does not bind a cnf.jwk key for HTTP PoP");
  }
  const jwsResult = await verifyCompactEs256Jws(rawPop.trim(), verified.leaf.cnf.jwk, {
    expectedTyp: MANDATE_POP_JWS_TYP,
    maxLength: maxPopBytes
  });
  if (!jwsResult.ok) {
    const code = jwsResult.code === "invalid_signature" ? "pop_invalid_signature" : jwsResult.code === "invalid_public_key" ? "invalid_public_key" : "invalid_pop";
    return fail("pop.signature", code, jwsResult.detail);
  }
  const pop = hasOnlyKeys(jwsResult.header, PROOF_JWS_HEADER_KEYS) ? parsePopPayload(jwsResult.payload) : null;
  if (pop === null) {
    return fail("pop.payload", "invalid_pop", "Malformed mandate-pop+jws payload claims");
  }
  pass("pop.signature", "ES256 PoP verified against leaf cnf.jwk");
  if (pop.chain_digest !== verified.chainDigest) {
    return fail("pop.chain_digest", "pop_chain_mismatch", "PoP chain_digest does not match X-Mandate-Proof chainDigest");
  }
  pass("pop.chain_digest", `bound to ${verified.chainDigest.slice(0, 16)}...`);
  if (options.expectedRequestOrigin !== undefined && norm.origin !== options.expectedRequestOrigin) {
    return fail("pop.request", "pop_request_mismatch", `Request origin ${norm.origin} does not match expectedRequestOrigin`);
  }
  if (pop.method !== norm.method || pop.origin !== norm.origin || pop.path !== norm.path || pop.query !== norm.query) {
    return fail("pop.request", "pop_request_mismatch", "PoP method/origin/path/query does not match HTTP request");
  }
  pass("pop.request", `${pop.method} ${pop.origin}${pop.path}${pop.query ? `?${pop.query}` : ""}`);
  const bodyBytes = await readHttpBodyBytes(request, options.body);
  if (pop.body_sha256 !== undefined) {
    const actualHash = await sha256Base64Url(bodyBytes ?? new Uint8Array(0));
    if (actualHash !== pop.body_sha256) {
      return fail("pop.body", "pop_body_mismatch", "Request body SHA-256 does not match signed body_sha256");
    }
    pass("pop.body", `body_sha256 verified (${bodyBytes?.byteLength ?? 0} bytes)`);
  } else if (bodyBytes !== undefined && bodyBytes.byteLength > 0 || options.requireBodyHash === true) {
    return fail("pop.body", "pop_body_mismatch", "Request body present (or requireBodyHash enabled) without signed body_sha256");
  }
  const maxAge = options.maxPopAgeSeconds ?? DEFAULT_MAX_POP_AGE_SECONDS;
  const maxSkew = options.maxClockSkewSeconds ?? DEFAULT_MAX_CLOCK_SKEW_SECONDS;
  if (!Number.isFinite(now) || !Number.isFinite(maxAge) || maxAge <= 0 || !Number.isFinite(maxSkew) || maxSkew < 0) {
    return fail("pop.freshness", "pop_expired", "Invalid freshness clock or window bounds");
  }
  if (now - pop.iat > maxAge) {
    return fail("pop.freshness", "pop_expired", `PoP age ${now - pop.iat}s exceeds maxPopAgeSeconds (${maxAge}s)`);
  }
  if (pop.iat - now > maxSkew) {
    return fail("pop.freshness", "pop_expired", `PoP iat is ${pop.iat - now}s ahead of clock (maxClockSkewSeconds=${maxSkew}s)`);
  }
  pass("pop.freshness", `age=${now - pop.iat}s within [-${maxSkew}s, +${maxAge}s]`);
  let requiredScope = null;
  if (options.scopeMapper !== undefined) {
    let mapped;
    try {
      mapped = options.scopeMapper(norm);
    } catch {
      return fail("http.scope", "scope_mapping_failed", "Custom scopeMapper threw while mapping HTTP request");
    }
    if (mapped !== null) {
      if (typeof mapped !== "string" || holdsMandateBearer(mapped) || canonicalScope(mapped) !== mapped) {
        return fail("http.scope", "scope_mapping_failed", "Custom scopeMapper returned an invalid or non-canonical scope");
      }
      requiredScope = mapped;
    }
  } else {
    requiredScope = defaultHttpScopeMapper(norm);
    if (requiredScope === null) {
      return fail("http.scope", "not_covered", "HTTP request could not be mapped to a canonical mandate:http:request scope");
    }
  }
  let coveredBy = null;
  if (requiredScope !== null) {
    coveredBy = coveringScope(verified.leaf.scopes, requiredScope, narrowsCtx);
    if (coveredBy === null) {
      return fail("http.scope", "not_covered", `Leaf mandate scopes do not cover ${requiredScope}`);
    }
    pass("http.scope", `covered by ${coveredBy}`);
  }
  if (options.replayStore !== undefined) {
    const replayExpiresAt = pop.iat + maxAge + maxSkew + 1;
    const accepted = await options.replayStore.consume(pop.jti, replayExpiresAt, now);
    if (!accepted) {
      return fail("pop.replay", "pop_replayed", "PoP jti nonce was already consumed, or the replay store is full");
    }
    pass("pop.replay", `jti=${pop.jti} recorded until ${replayExpiresAt}`);
  }
  return {
    ok: true,
    checks,
    rootDigest: verified.rootDigest,
    chainDigest: verified.chainDigest,
    depth: verified.depth,
    root: verified.root,
    links: verified.links,
    leaf: verified.leaf,
    coveredBy,
    requiredScope,
    pop,
    request: norm
  };
}
// playground/src/edge-pop.ts
function esc(raw) {
  return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function flipPopSignatureByte(jws) {
  const parts = jws.split(".");
  if (parts.length !== 3)
    throw new Error("Expected compact 3-part JWS");
  const bytes = base64UrlDecode(parts[2]);
  if (!bytes || bytes.length === 0)
    throw new Error("Invalid PoP signature bytes");
  const mutated = new Uint8Array(bytes);
  mutated[0] = mutated[0] ^ 1;
  parts[2] = base64UrlEncode(mutated);
  return parts.join(".");
}

class EdgePopController {
  replayStore = createMemoryReplayStore();
  lastAccepted = null;
  reset() {
    this.replayStore.clear();
    this.lastAccepted = null;
  }
  async run(scenario, ctx) {
    if (scenario === "authorized-get") {
      const signed = await signHttpRequest({ method: "GET", url: ctx.targetUrl }, ctx.proof, ctx.holder.privateKey);
      const t0 = performance.now();
      const result = await verifyHttpRequest({ method: "GET", url: ctx.targetUrl, headers: signed.headers }, { expectedRpId: ctx.rpId, replayStore: this.replayStore });
      const elapsedMs = performance.now() - t0;
      if (result.ok) {
        this.lastAccepted = { url: ctx.targetUrl, signed };
      }
      return {
        scenario,
        label: "Authorized Agent Browser GET (leaf cnf.jwk ES256 PoP)",
        targetUrl: ctx.targetUrl,
        elapsedMs,
        result,
        signed
      };
    }
    if (scenario === "replay-diff-path") {
      const signed = await signHttpRequest({ method: "GET", url: ctx.targetUrl }, ctx.proof, ctx.holder.privateKey);
      const t0 = performance.now();
      const result = await verifyHttpRequest({ method: "GET", url: ctx.altPathUrl, headers: signed.headers }, { expectedRpId: ctx.rpId, replayStore: this.replayStore });
      return {
        scenario,
        label: `Replay signed PoP on different path (${new URL(ctx.altPathUrl).pathname})`,
        targetUrl: ctx.altPathUrl,
        elapsedMs: performance.now() - t0,
        result,
        signed
      };
    }
    if (scenario === "stolen-no-key") {
      const signed = await signHttpRequest({ method: "GET", url: ctx.targetUrl }, ctx.proof, ctx.holder.privateKey);
      const t0 = performance.now();
      const result = await verifyHttpRequest({ method: "GET", url: ctx.targetUrl, headers: { [MANDATE_PROOF_HEADER]: signed.proofHeader } }, { expectedRpId: ctx.rpId, replayStore: this.replayStore });
      return {
        scenario,
        label: "Stolen X-Mandate-Proof presented without leaf cnf.jwk PoP",
        targetUrl: ctx.targetUrl,
        elapsedMs: performance.now() - t0,
        result,
        signed: null
      };
    }
    if (scenario === "flip-pop-byte") {
      const signed = await signHttpRequest({ method: "GET", url: ctx.targetUrl }, ctx.proof, ctx.holder.privateKey);
      const mutatedPop = flipPopSignatureByte(signed.pop);
      const t0 = performance.now();
      const result = await verifyHttpRequest({
        method: "GET",
        url: ctx.targetUrl,
        headers: {
          [MANDATE_PROOF_HEADER]: signed.proofHeader,
          [MANDATE_POP_HEADER]: mutatedPop
        }
      }, { expectedRpId: ctx.rpId, replayStore: this.replayStore });
      return {
        scenario,
        label: "Flipped 1 bit in X-Mandate-Pop ES256 signature segment",
        targetUrl: ctx.targetUrl,
        elapsedMs: performance.now() - t0,
        result,
        signed
      };
    }
    let replayTarget = this.lastAccepted;
    if (!replayTarget) {
      const fresh = await this.run("authorized-get", ctx);
      if (fresh.signed) {
        replayTarget = { url: ctx.targetUrl, signed: fresh.signed };
      }
    }
    if (!replayTarget) {
      throw new Error("Sign a proof covering the Edge URL first to test jti replay.");
    }
    const t0 = performance.now();
    const result = await verifyHttpRequest({ method: "GET", url: replayTarget.url, headers: replayTarget.signed.headers }, { expectedRpId: ctx.rpId, replayStore: this.replayStore });
    return {
      scenario,
      label: `Replayed exact X-Mandate-Pop (duplicate jti=${replayTarget.signed.payload.jti})`,
      targetUrl: replayTarget.url,
      elapsedMs: performance.now() - t0,
      result,
      signed: replayTarget.signed
    };
  }
}
function renderEdgePopResultHtml(outcome) {
  const timing = `${outcome.elapsedMs.toFixed(2)} ms · Edge WebCrypto`;
  const checksHtml = outcome.result.checks.slice(-5).map((c) => `<li><span class="${c.ok ? "txt-ok" : "txt-err"}">${c.ok ? "PASS" : "FAIL"}</span> <code class="mono">${esc(c.name)}</code> — <span class="muted">${esc(c.detail)}</span></li>`).join("");
  const popPayloadBox = outcome.signed ? `<details class="canon-details">
        <summary>Inspect <code>mandate-pop+jws</code> Payload &amp; Wire Headers</summary>
        <pre class="code-box mono">${esc(JSON.stringify(outcome.signed.payload, null, 2))}</pre>
      </details>` : "";
  if (!outcome.result.ok) {
    const httpStatus = outcome.result.code === "not_covered" ? "403" : "401";
    return `
      <div class="verdict-banner verdict-fail" data-testid="pop-banner">
        <div>
          <div class="verdict-title" data-testid="pop-status">EDGE REFUSED (${httpStatus})</div>
          <div class="mono small" data-testid="pop-code">code: ${esc(outcome.result.code)}</div>
        </div>
        <span class="mono small muted tabular">${esc(timing)}</span>
      </div>
      <p class="small"><strong>${esc(outcome.label)}</strong></p>
      <p class="small muted">${esc(outcome.result.detail)}</p>
      <ul class="check-list">${checksHtml}</ul>
      ${popPayloadBox}
    `;
  }
  return `
    <div class="verdict-banner verdict-pass" data-testid="pop-banner">
      <div>
        <div class="verdict-title" data-testid="pop-status">EDGE ALLOWED (200)</div>
        <div class="mono small" data-testid="pop-code">jti=${esc(outcome.result.pop.jti)} · depth=${outcome.result.depth}</div>
      </div>
      <span class="mono small muted tabular">${esc(timing)}</span>
    </div>
    <p class="small"><strong>${esc(outcome.label)}</strong></p>
    <div class="mono tiny muted">covered_by: ${esc(outcome.result.coveredBy ?? "custom")}</div>
    <ul class="check-list">${checksHtml}</ul>
    ${popPayloadBox}
  `;
}

// playground/src/presets.ts
var PLAYGROUND_PRESETS = [
  {
    id: "agent-browser-fintech",
    label: "Agent Browser & Fintech API (HTTP PoP + Browser)",
    latticeBadge: "url: prefix + set + level",
    rootScopes: [
      "mandate:http:request?methods=DELETE,GET,POST&target=url:api.bank.example/v1",
      "mandate:browser:act?ops=write&origin=app.bank.example"
    ],
    narrowedChildScopes: [
      "mandate:http:request?methods=GET&target=url:api.bank.example/v1/accounts",
      "mandate:browser:act?ops=read&origin=app.bank.example"
    ],
    widenedChildScopes: [
      "mandate:http:request?methods=DELETE,GET,POST,PUT&target=url:api.bank.example"
    ],
    probeScope: "mandate:http:request?methods=GET&target=url:api.bank.example/v1/accounts/acct_42",
    edgeUrl: "https://api.bank.example/v1/accounts/acct_42?limit=10",
    edgeAltPathUrl: "https://api.bank.example/v1/transfers",
    maxDepth: 2,
    maxUses: 10,
    ttlSeconds: 1800
  },
  {
    id: "refund-cap",
    label: "Refund Agent (int + ref)",
    latticeBadge: "int <= & github: prefix",
    rootScopes: ["mandate:tool:call?max_amount=5000&resource=github:acme/payments&tool=refund"],
    narrowedChildScopes: ["mandate:tool:call?max_amount=1500&resource=github:acme/payments/issues/42&tool=refund"],
    widenedChildScopes: ["mandate:tool:call?max_amount=9000&resource=github:acme/payments&tool=refund"],
    probeScope: "mandate:tool:call?max_amount=1200&resource=github:acme/payments/issues/42&tool=refund",
    edgeUrl: "https://api.bank.example/v1/accounts/acct_42?limit=10",
    edgeAltPathUrl: "https://api.bank.example/v1/transfers",
    maxDepth: 2,
    maxUses: 5,
    ttlSeconds: 3600
  },
  {
    id: "http-methods",
    label: "HTTP Gateway (set + url:)",
    latticeBadge: "set subset & url: prefix",
    rootScopes: ["mandate:http:request?methods=DELETE,GET,POST&target=url:api.example.com"],
    narrowedChildScopes: ["mandate:http:request?methods=GET,POST&target=url:api.example.com/v1/orders"],
    widenedChildScopes: ["mandate:http:request?methods=DELETE,GET,POST,PUT&target=url:api.example.com"],
    probeScope: "mandate:http:request?methods=GET&target=url:api.example.com/v1/orders/99",
    edgeUrl: "https://api.example.com/v1/orders/99?expand=items",
    edgeAltPathUrl: "https://api.example.com/v1/admin/tokens",
    maxDepth: 2,
    maxUses: 10,
    ttlSeconds: 3600
  },
  {
    id: "file-sandbox",
    label: "File Sandbox (int + path:)",
    latticeBadge: "int <= & path: prefix",
    rootScopes: ["mandate:file:write?max_bytes=1048576&path=path:src"],
    narrowedChildScopes: ["mandate:file:write?max_bytes=32768&path=path:src/components"],
    widenedChildScopes: ["mandate:file:write?max_bytes=2097152&path=path:etc"],
    probeScope: "mandate:file:write?max_bytes=4096&path=path:src/components/button.ts",
    edgeUrl: "https://api.bank.example/v1/accounts/acct_42?limit=10",
    edgeAltPathUrl: "https://api.bank.example/v1/transfers",
    maxDepth: 2,
    maxUses: 8,
    ttlSeconds: 1800
  },
  {
    id: "browser-level",
    label: "Browser Agent (level)",
    latticeBadge: "level write -> read",
    rootScopes: ["mandate:browser:act?ops=write&origin=docs.example.com"],
    narrowedChildScopes: ["mandate:browser:act?ops=read&origin=docs.example.com"],
    widenedChildScopes: ["mandate:browser:act?ops=write&origin=admin.example.com"],
    probeScope: "mandate:browser:act?ops=read&origin=docs.example.com",
    edgeUrl: "https://api.bank.example/v1/accounts/acct_42?limit=10",
    edgeAltPathUrl: "https://api.bank.example/v1/transfers",
    maxDepth: 2,
    maxUses: 4,
    ttlSeconds: 1800
  },
  {
    id: "role-delegation",
    label: "Role Delegation (role -> verb)",
    latticeBadge: "role:tpm@1 -> gate:skip",
    rootScopes: ["mandate:role:tpm@1?work_ref=github:acme"],
    narrowedChildScopes: ["mandate:gate:skip?gate=plan-review&work_ref=github:acme/service"],
    widenedChildScopes: ["mandate:role:tpm@2?work_ref=github:acme"],
    probeScope: "mandate:gate:skip?gate=plan-review&work_ref=github:acme/service/pull/7",
    edgeUrl: "https://api.bank.example/v1/accounts/acct_42?limit=10",
    edgeAltPathUrl: "https://api.bank.example/v1/transfers",
    maxDepth: 3,
    maxUses: 6,
    ttlSeconds: 3600
  }
];
function presetById(id) {
  return PLAYGROUND_PRESETS.find((preset) => preset.id === id) ?? PLAYGROUND_PRESETS[0];
}
function applyPresetToDom(preset) {
  const val = (id, next) => {
    const el = document.getElementById(id);
    if (el)
      el.value = next;
  };
  val("root-scopes", preset.rootScopes.join(`
`));
  val("root-depth", String(preset.maxDepth));
  val("root-uses", String(preset.maxUses));
  val("root-ttl", String(preset.ttlSeconds));
  val("child-scopes", preset.narrowedChildScopes.join(`
`));
  val("child-depth", String(Math.max(0, preset.maxDepth - 1)));
  val("child-uses", String(Math.max(1, Math.min(2, preset.maxUses))));
  val("child-ttl", "900");
  val("probe-scope", preset.probeScope);
  val("edge-url", preset.edgeUrl);
}

// playground/src/render.ts
function esc2(raw) {
  return raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function formatIso(epochSeconds) {
  return new Date(epochSeconds * 1000).toISOString().replace(".000Z", "Z");
}
function renderWysiwysHtml(prepared, holderThumbprint) {
  const sentences = prepared.sentences.map(({ scope, sentence }) => sentence ? `<li><span class="pill pill-ok">REGISTERED</span> <strong>${esc2(sentence)}</strong><div class="mono muted small">${esc2(scope)}</div></li>` : `<li><span class="pill pill-err">UNREGISTERED</span> <code class="mono">${esc2(scope)}</code></li>`).join("");
  const cnfLine = holderThumbprint ? `Ephemeral P-256 cnf.jwk (${esc2(holderThumbprint)}…)` : "Generated automatically on sign";
  return `
    <div class="wysiwys-grid">
      <div>
        <div class="label-cap">1. Plain-Language Authority</div>
        <ul class="sentence-list">${sentences || `<li class="muted">Enter at least one canonical scope.</li>`}</ul>
      </div>
      <div>
        <div class="label-cap">2. Grant Diff (Empty → Root)</div>
        <dl class="diff-dl">
          <dt>Principal</dt><dd class="mono">${esc2(prepared.request.principal.member_id)}</dd>
          <dt>Limits</dt><dd class="mono tabular">max_depth=${prepared.request.max_depth} · max_uses=${prepared.request.max_uses}</dd>
          <dt>Expires</dt><dd class="mono tabular">${esc2(formatIso(prepared.request.exp))}</dd>
          <dt>Delegation Key</dt><dd class="mono">${cnfLine}</dd>
        </dl>
      </div>
    </div>
    <div class="digest-bar">
      <span class="label-cap">WebAuthn Challenge Digest (SHA-256)</span>
      <code class="mono digest-value" data-testid="root-digest">${esc2(prepared.digest)}</code>
    </div>
    <details class="canon-details">
      <summary>3. Exact Canonical Request Bytes (${prepared.canonical.length} bytes)</summary>
      <pre class="code-box mono" data-testid="canonical-bytes">${esc2(prepared.canonical)}</pre>
    </details>
  `;
}
function renderNarrowsPreview(input) {
  const scopesOk = narrowsAll(input.parentScopes, input.childScopes);
  const depthOk = input.parentDepth > 0 && input.childDepth >= 0 && input.childDepth < input.parentDepth;
  const usesOk = input.childUses >= 1 && input.childUses <= input.parentUses;
  const expOk = input.childExp <= input.parentExp && input.childExp > Math.floor(Date.now() / 1000);
  const ok = scopesOk && depthOk && usesOk && expOk;
  const badge = ok ? `<span class="pill pill-ok" data-testid="narrows-status">NARROWED · VALID</span>` : `<span class="pill pill-err" data-testid="narrows-status">WIDENED · REFUSED</span>`;
  const row = (pass, label, detail) => `<li><span class="${pass ? "txt-ok" : "txt-err"}">${pass ? "PASS" : "FAIL"}</span> <strong>${esc2(label)}</strong> — <span class="mono">${esc2(detail)}</span></li>`;
  const sentences = input.childScopes.map((s) => describeMandateScope(s) ?? `Unregistered: ${s}`).map((line) => `<div class="small muted">→ ${esc2(line)}</div>`).join("");
  const html = `
    <div class="row-between">
      <div><strong>Live <code>narrows()</code> Evaluation</strong>${sentences}</div>
      ${badge}
    </div>
    <ul class="check-list">
      ${row(scopesOk, "narrowsAll(parent, child)", scopesOk ? "every child scope covered by a parent scope" : "child widens or escapes parent scope lattice")}
      ${row(depthOk, "max_depth", `child ${input.childDepth} < parent ${input.parentDepth}`)}
      ${row(usesOk, "max_uses", `child ${input.childUses} <= parent ${input.parentUses}`)}
      ${row(expOk, "exp", `child ${formatIso(input.childExp)} <= parent ${formatIso(input.parentExp)}`)}
    </ul>
  `;
  return { ok, html };
}
function renderVerifyResultHtml(result, elapsedMs, tamperNote, keyMode) {
  const checksHtml = renderCheckList(result.checks);
  const timing = `${elapsedMs.toFixed(2)} ms · 0 network calls`;
  const simBanner = keyMode === "simulated" ? `<p class="sim-banner" data-testid="sim-warning-banner"><strong>SIMULATED SOFTWARE KEY (DEMO ONLY):</strong> Signed with an ephemeral in-memory P-256 WebCrypto key instead of hardware Touch ID / YubiKey.</p>` : "";
  if (!result.ok) {
    return `
      <div class="verdict-banner verdict-fail" data-testid="verify-banner">
        <div>
          <div class="verdict-title" data-testid="verify-status">REJECTED BY WEBCRYPTO</div>
          <div class="mono small" data-testid="verify-code">code: ${esc2(result.code)}</div>
        </div>
        <span class="mono small muted tabular">${esc2(timing)}</span>
      </div>
      ${simBanner}
      ${tamperNote ? `<p class="tamper-note">${esc2(tamperNote)}</p>` : ""}
      <p class="small">${esc2(result.detail)}</p>
      <ul class="check-list">${checksHtml}</ul>
    `;
  }
  const rootBadge = keyMode === "simulated" ? `<span class="pill pill-warn">ROOT · SIMULATED KEY</span>` : `<span class="pill pill-sky">ROOT · PASSKEY</span>`;
  const hopsHtml = [
    `<div class="hop-card">
      <div class="row-between">${rootBadge}<span class="mono small tabular">depth=${result.root.max_depth} · uses=${result.root.max_uses}</span></div>
      <div class="mono small">${result.root.scopes.map((s) => esc2(s)).join("<br/>")}</div>
      <div class="mono tiny muted">root_digest: ${esc2(result.rootDigest)}</div>
    </div>`,
    ...result.links.map((link, idx) => `
      <div class="hop-arrow">↓ attenuated ES256 JWS (hop ${idx + 1})</div>
      <div class="hop-card">
        <div class="row-between"><span class="pill pill-ok">LINK ${idx + 1} · cnf.jwk</span><span class="mono small tabular">depth=${link.max_depth} · uses=${link.max_uses}</span></div>
        <div class="mono small">${link.scopes.map((s) => esc2(s)).join("<br/>")}</div>
        <div class="mono tiny muted">parent_digest: ${esc2(link.parent_digest)}</div>
      </div>`)
  ].join("");
  return `
    <div class="verdict-banner verdict-pass" data-testid="verify-banner">
      <div>
        <div class="verdict-title" data-testid="verify-status">VERIFIED OFFLINE</div>
        <div class="mono small tabular" data-testid="verify-summary">depth=${result.depth} · chain_digest=${esc2(result.chainDigest.slice(0, 18))}…${result.coveredBy ? ` · covered` : ""}</div>
      </div>
      <span class="mono small muted tabular">${esc2(timing)}</span>
    </div>
    ${simBanner}
    <div class="chain-stack" data-testid="chain-view">${hopsHtml}</div>
    <ul class="check-list">${checksHtml}</ul>
  `;
}
function renderLegacyResultHtml(result, elapsedMs) {
  const checksHtml = renderCheckList(result.checks);
  const timing = `${elapsedMs.toFixed(2)} ms · 0 network calls`;
  if (!result.ok) {
    return `
      <div class="verdict-banner verdict-fail" data-testid="standalone-banner">
        <div>
          <div class="verdict-title" data-testid="standalone-status">REJECTED (${esc2(result.code)})</div>
          <div class="small">${esc2(result.detail)}</div>
        </div>
        <span class="mono small muted tabular">${esc2(timing)}</span>
      </div>
      <ul class="check-list">${checksHtml}</ul>
    `;
  }
  return `
    <div class="verdict-banner verdict-pass" data-testid="standalone-banner">
      <div>
        <div class="verdict-title" data-testid="standalone-status">VERIFIED OFFLINE (legacy mandate-offline-proof@1)</div>
        <div class="small">${esc2(String(result.rootPayload.statement ?? "Verified attestation"))}</div>
      </div>
      <span class="mono small muted tabular">${esc2(timing)}</span>
    </div>
    <ul class="check-list">${checksHtml}</ul>
  `;
}
function renderCheckList(checks) {
  return checks.map((c) => `<li><span class="${c.ok ? "txt-ok" : "txt-err"}">${c.ok ? "PASS" : "FAIL"}</span> <code class="mono">${esc2(c.name)}</code> — <span class="muted">${esc2(c.detail)}</span></li>`).join("");
}
function renderInvalidJsonHtml(message) {
  return `<div class="verdict-banner verdict-fail" data-testid="standalone-banner"><div class="verdict-title" data-testid="standalone-status">INVALID JSON</div><div class="small">${esc2(message)}</div></div>`;
}

// playground/src/simulated-key.ts
async function enrolSimulatedKey(signerName, rpId) {
  const cleanName = signerName.trim() || "Operator";
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  if (!jwk.x || !jwk.y) {
    throw new Error("WebCrypto failed to export simulated P-256 coordinates.");
  }
  const rawId = crypto.getRandomValues(new Uint8Array(16));
  const rawBuf = new Uint8Array(new ArrayBuffer(rawId.byteLength));
  rawBuf.set(rawId);
  return {
    mode: "simulated",
    credentialId: `sim_${base64UrlEncode(rawBuf)}`,
    rawId: rawBuf,
    rpId,
    signerName: cleanName,
    memberId: `mem_${generateUlid()}`,
    publicKeyJwk: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y },
    simulatedPrivateKey: pair.privateKey
  };
}
async function signPreparedRootSimulated(prepared, passkey) {
  if (!passkey.simulatedPrivateKey) {
    throw new Error("Simulated software key is missing its private CryptoKey.");
  }
  const rpIdHash = await sha256(passkey.rpId);
  const authData = new Uint8Array(new ArrayBuffer(37));
  authData.set(rpIdHash, 0);
  authData[32] = 5;
  authData[36] = 1;
  const origin = typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null" ? window.location.origin : `https://${passkey.rpId}`;
  const clientDataBytes = utf8Encode(JSON.stringify({
    type: "webauthn.get",
    challenge: prepared.digest,
    origin,
    crossOrigin: false
  }));
  const clientDataHash = await sha256(clientDataBytes);
  const signedPayload = new Uint8Array(new ArrayBuffer(authData.length + clientDataHash.length));
  signedPayload.set(authData, 0);
  signedPayload.set(clientDataHash, authData.length);
  const rawSig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, passkey.simulatedPrivateKey, signedPayload));
  const derSig = p1363ToDer(rawSig);
  if (derSig === null) {
    throw new Error("Failed to DER-encode simulated ECDSA P-256 signature.");
  }
  return {
    version: "mandate-proof@1",
    root: {
      request: prepared.request,
      public_key_jwk: passkey.publicKeyJwk,
      webauthn: {
        rpId: passkey.rpId,
        credentialId: passkey.credentialId,
        authenticatorData: base64UrlEncode(authData),
        clientDataJSON: base64UrlEncode(clientDataBytes),
        signature: base64UrlEncode(derSig)
      }
    },
    links: []
  };
}

// playground/src/tamper.ts
function cloneProof(proof) {
  return JSON.parse(JSON.stringify(proof));
}
function flipSingleByte(b64u, byteIndex) {
  const bytes = base64UrlDecode(b64u);
  if (bytes === null || bytes.length === 0) {
    throw new Error("Cannot flip a byte in empty or invalid base64url input");
  }
  const idx = byteIndex !== undefined ? Math.max(0, Math.min(bytes.length - 1, byteIndex)) : Math.floor(bytes.length / 2);
  const mutated = new Uint8Array(bytes);
  mutated[idx] = mutated[idx] ^ 1;
  return base64UrlEncode(mutated);
}
function mutateLastChar(text) {
  if (text.length === 0)
    return "x";
  const last = text.charCodeAt(text.length - 1);
  if (last >= 48 && last <= 57) {
    const nextDigit = last === 57 ? "8" : String.fromCharCode(last + 1);
    return text.slice(0, -1) + nextDigit;
  }
  const replacement = last === 122 ? "y" : "z";
  return text.slice(0, -1) + replacement;
}
function tamperScopeByte(proof) {
  const next = cloneProof(proof);
  const first = next.root.request.scopes[0] ?? "mandate:tool:call?tool=demo";
  const mutated = mutateLastChar(first);
  next.root.request.scopes[0] = mutated;
  return {
    kind: "scope-byte",
    summary: `Mutated 1 byte in root.request.scopes[0] ("${first}" -> "${mutated}")`,
    expectedCode: "challenge_mismatch",
    proof: next
  };
}
function tamperSignatureByte(proof) {
  const next = cloneProof(proof);
  next.root.webauthn.signature = flipSingleByte(next.root.webauthn.signature);
  return {
    kind: "signature-byte",
    summary: "Flipped 1 bit inside root.webauthn.signature (ASN.1 DER ECDSA P-256)",
    expectedCode: "invalid_signature",
    proof: next
  };
}
function tamperClearUvBit(proof) {
  const next = cloneProof(proof);
  const authData = base64UrlDecode(next.root.webauthn.authenticatorData);
  if (authData === null || authData.length < 37) {
    throw new Error("authenticatorData is shorter than 37 bytes");
  }
  const mutated = new Uint8Array(authData);
  mutated[32] = mutated[32] & ~4;
  next.root.webauthn.authenticatorData = base64UrlEncode(mutated);
  return {
    kind: "clear-uv",
    summary: "Cleared UV bit (0x04) in root.webauthn.authenticatorData[32]",
    expectedCode: "user_verification_required",
    proof: next
  };
}
function tamperChildLinkByte(proof) {
  const next = cloneProof(proof);
  if (next.links.length === 0) {
    throw new Error("Attenuate at least one child link first to tamper a child JWS.");
  }
  const idx = next.links.length - 1;
  const parts = next.links[idx].split(".");
  if (parts.length !== 3) {
    throw new Error("Child link is not a 3-segment compact JWS.");
  }
  parts[2] = flipSingleByte(parts[2]);
  next.links[idx] = parts.join(".");
  return {
    kind: "child-link-byte",
    summary: `Flipped 1 bit in links[${idx}] ES256 JWS signature`,
    expectedCode: "invalid_signature",
    proof: next
  };
}
function applyTamper(proof, kind) {
  switch (kind) {
    case "scope-byte":
      return tamperScopeByte(proof);
    case "signature-byte":
      return tamperSignatureByte(proof);
    case "clear-uv":
      return tamperClearUvBit(proof);
    case "child-link-byte":
      return tamperChildLinkByte(proof);
  }
}

// playground/src/verifier-tab.ts
var byId = (id) => {
  const el = document.getElementById(id);
  if (!el)
    throw new Error(`Missing DOM element #${id}`);
  return el;
};
function switchPlaygroundTab(tab) {
  byId("panel-ceremony").hidden = tab !== "ceremony";
  byId("panel-verifier").hidden = tab !== "verifier";
  byId("tab-ceremony").classList.toggle("tab-active", tab === "ceremony");
  byId("tab-verifier").classList.toggle("tab-active", tab === "verifier");
}
async function runStandaloneVerify() {
  const raw = byId("standalone-input").value.trim();
  const rpId = byId("standalone-rpid").value.trim();
  const scope = byId("standalone-scope").value.trim();
  const out = byId("standalone-output");
  try {
    const parsed = JSON.parse(raw);
    const t0 = performance.now();
    if (parsed.version === MANDATE_LEGACY_PROOF_VERSION) {
      const legacy = await verifyAttestationBundle(parsed, { ...rpId ? { expectedRpId: rpId } : {} });
      out.innerHTML = renderLegacyResultHtml(legacy, performance.now() - t0);
      return;
    }
    const res = await verifyOfflineProof(parsed, {
      ...rpId ? { expectedRpId: rpId } : {},
      ...scope ? { requiredScope: scope } : {}
    });
    out.innerHTML = renderVerifyResultHtml(res, performance.now() - t0, null).replaceAll('data-testid="verify-', 'data-testid="standalone-');
  } catch (err) {
    out.innerHTML = renderInvalidJsonHtml(err instanceof Error ? err.message : String(err));
  }
}
function openInStandaloneVerifier(proofJson, rpId, requiredScope) {
  byId("standalone-input").value = proofJson;
  byId("standalone-rpid").value = rpId;
  byId("standalone-scope").value = requiredScope;
  switchPlaygroundTab("verifier");
  runStandaloneVerify();
}
function downloadProofBundle(proof) {
  const blob = new Blob([`${JSON.stringify(proof, null, 2)}
`], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "mandate-proof.json";
  a.click();
}
async function copyProofBundle(proof) {
  const text = `${JSON.stringify(proof, null, 2)}
`;
  await navigator.clipboard?.writeText(text).catch(() => {});
  return text.length;
}
function setStatus(id, message, tone = "ok") {
  const el = byId(id);
  el.textContent = message;
  el.className = tone === "err" ? "status-msg txt-err" : tone === "warn" ? "status-msg txt-warn" : "status-msg txt-ok";
}
function updateKeyModeBadge(mode) {
  const badge = byId("key-mode-badge");
  if (mode === null) {
    badge.className = "pill pill-muted";
    badge.textContent = "NO KEY ENROLLED";
  } else if (mode === "simulated") {
    badge.className = "pill pill-warn";
    badge.textContent = "SIMULATED SOFTWARE KEY · DEMO ONLY";
  } else {
    badge.className = "pill pill-ok";
    badge.textContent = "HARDWARE PASSKEY · WEBAUTHN UP=1 UV=1";
  }
}

// playground/src/webauthn.ts
async function generateEphemeralHolderKey() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  if (!jwk.x || !jwk.y) {
    throw new Error("WebCrypto failed to export P-256 public coordinates");
  }
  const publicJwk = { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y };
  const digestBytes = await sha256(canonicalJson(publicJwk));
  return {
    privateKey: pair.privateKey,
    publicJwk,
    thumbprint: base64UrlEncode(digestBytes).slice(0, 16)
  };
}
async function enrolBrowserPasskey(signerName, rpId) {
  if (typeof navigator === "undefined" || !navigator.credentials?.create) {
    throw new Error("WebAuthn is unavailable in this browser context. Open over https:// or http://localhost, or use the Simulated Software Key.");
  }
  const cleanName = signerName.trim() || "Operator";
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userId = crypto.getRandomValues(new Uint8Array(16));
  const created = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: "Mandate v1 Passkey Playground", id: rpId },
      user: { id: userId, name: cleanName, displayName: cleanName },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      authenticatorSelection: { userVerification: "required", residentKey: "preferred" },
      attestation: "none",
      timeout: 60000
    }
  });
  if (!(created instanceof PublicKeyCredential)) {
    throw new Error("Passkey enrolment was cancelled or returned an unexpected credential.");
  }
  const attResponse = created.response;
  if (typeof attResponse.getPublicKey !== "function") {
    throw new Error("Browser does not support AuthenticatorAttestationResponse.getPublicKey().");
  }
  const spki = attResponse.getPublicKey();
  if (!spki) {
    throw new Error("Authenticator did not return an SPKI public key (expected ES256 P-256).");
  }
  const imported = await crypto.subtle.importKey("spki", spki, { name: "ECDSA", namedCurve: "P-256" }, true, ["verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", imported);
  if (!jwk.x || !jwk.y) {
    throw new Error("Exported passkey JWK is missing P-256 coordinates.");
  }
  const rawBytes = new Uint8Array(new ArrayBuffer(created.rawId.byteLength));
  rawBytes.set(new Uint8Array(created.rawId));
  return {
    mode: "hardware",
    credentialId: base64UrlEncode(rawBytes),
    rawId: rawBytes,
    rpId,
    signerName: cleanName,
    memberId: `mem_${generateUlid()}`,
    publicKeyJwk: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }
  };
}
function normalizeScopeLines(raw) {
  return raw.split(`
`).map((line) => line.trim()).filter((line) => line.length > 0).map((line) => canonicalScope(line) ?? line);
}
async function prepareRootCeremony(draft) {
  const now = draft.nowSeconds ?? Math.floor(Date.now() / 1000);
  const ttl = Math.max(60, Math.min(86400, Math.floor(draft.ttlSeconds) || 3600));
  const maxDepth = Math.max(0, Math.min(16, Math.floor(draft.maxDepth)));
  const maxUses = Math.max(1, Math.min(1e4, Math.floor(draft.maxUses) || 1));
  const request = Object.freeze({
    request_id: draft.requestId ?? generateUlid(),
    iat: now,
    exp: now + ttl,
    max_depth: maxDepth,
    max_uses: maxUses,
    scopes: Object.freeze([...draft.scopes]),
    principal: Object.freeze({ _tag: "member", member_id: draft.memberId }),
    ...draft.holderJwk ? { cnf: Object.freeze({ jwk: draft.holderJwk }) } : {}
  });
  const canonical = canonicalJson(request);
  const digest = await rootRequestDigest(request);
  const sentences = request.scopes.map((scope) => ({
    scope,
    sentence: describeMandateScope(scope)
  }));
  return Object.freeze({ request, canonical, digest, sentences });
}
async function signPreparedRoot(prepared, passkey) {
  if (passkey.mode === "simulated") {
    return signPreparedRootSimulated(prepared, passkey);
  }
  if (typeof navigator === "undefined" || !navigator.credentials?.get) {
    throw new Error("WebAuthn navigator.credentials.get is unavailable in this browser context.");
  }
  const challenge = base64UrlDecode(prepared.digest);
  if (challenge === null) {
    throw new Error("Invalid canonical root digest.");
  }
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId: passkey.rpId,
      allowCredentials: [{ type: "public-key", id: passkey.rawId }],
      userVerification: "required",
      timeout: 60000
    }
  });
  if (!(assertion instanceof PublicKeyCredential)) {
    throw new Error("Passkey assertion was cancelled or returned an unexpected credential.");
  }
  const response = assertion.response;
  return {
    version: "mandate-proof@1",
    root: {
      request: prepared.request,
      public_key_jwk: passkey.publicKeyJwk,
      webauthn: {
        rpId: passkey.rpId,
        credentialId: base64UrlEncode(new Uint8Array(assertion.rawId)),
        authenticatorData: base64UrlEncode(new Uint8Array(response.authenticatorData)),
        clientDataJSON: base64UrlEncode(new Uint8Array(response.clientDataJSON)),
        signature: base64UrlEncode(new Uint8Array(response.signature))
      }
    },
    links: []
  };
}

// playground/src/main.ts
var $ = (id) => {
  const el = document.getElementById(id);
  if (!el)
    throw new Error(`Missing DOM element #${id}`);
  return el;
};
var state = {
  passkey: null,
  activeHolder: null,
  prepared: null,
  validProof: null,
  activeProof: null,
  lastVerified: null,
  tamperNote: null
};
var edgePop = new EdgePopController;
var defaultRpId = () => window.location.hostname || "localhost";
var currentRpId = () => $("rp-id").value.trim() || defaultRpId();
var errMsg = (err) => err instanceof Error ? err.message : String(err);
async function refreshWysiwys() {
  const scopes = normalizeScopeLines($("root-scopes").value);
  const memberId = state.passkey?.memberId ?? "mem_01J00000000000000000000000";
  state.prepared = await prepareRootCeremony({
    memberId,
    scopes,
    maxDepth: Number($("root-depth").value),
    maxUses: Number($("root-uses").value),
    ttlSeconds: Number($("root-ttl").value),
    ...state.activeHolder ? { holderJwk: state.activeHolder.publicJwk } : {}
  });
  $("wysiwys-preview").innerHTML = renderWysiwysHtml(state.prepared, state.activeHolder?.thumbprint ?? null);
}
function refreshNarrowsLive() {
  const verified = state.lastVerified;
  if (!verified || !verified.ok) {
    $("narrows-preview").innerHTML = `<p class="muted small">Sign a root mandate in Step 01 to enable live <code>narrows()</code> attenuation.</p>`;
    return;
  }
  const childTtl = Math.max(60, Number($("child-ttl").value) || 900);
  const preview = renderNarrowsPreview({
    parentScopes: verified.leaf.scopes,
    parentDepth: verified.leaf.max_depth,
    parentUses: verified.leaf.max_uses,
    parentExp: verified.leaf.exp,
    childScopes: normalizeScopeLines($("child-scopes").value),
    childDepth: Math.max(0, Number($("child-depth").value)),
    childUses: Math.max(1, Number($("child-uses").value)),
    childExp: Math.floor(Date.now() / 1000) + childTtl
  });
  $("narrows-preview").innerHTML = preview.html;
}
function updateControls() {
  const hasProof = state.validProof !== null;
  const canAttenuate = hasProof && state.activeHolder !== null && Boolean(state.lastVerified?.ok && state.lastVerified.leaf.max_depth > 0);
  const canPop = hasProof && state.activeHolder !== null;
  $("btn-sign").disabled = state.passkey === null;
  $("btn-attenuate").disabled = !canAttenuate;
  $("btn-tamper-link").disabled = (state.validProof?.links.length ?? 0) === 0;
  for (const id of ["btn-tamper-scope", "btn-tamper-sig", "btn-tamper-uv", "btn-restore", "btn-download", "btn-copy-json", "btn-send-verifier"]) {
    $(id).disabled = !hasProof;
  }
  for (const id of ["btn-pop-ok", "btn-pop-replay-path", "btn-pop-no-key", "btn-pop-tamper", "btn-pop-replay-jti"]) {
    $(id).disabled = !canPop;
  }
  updateKeyModeBadge(state.passkey?.mode ?? null);
}
async function verifyAndRenderActive() {
  if (!state.activeProof)
    return;
  const probeScope = $("probe-scope").value.trim();
  const t0 = performance.now();
  const result = await verifyOfflineProof(state.activeProof, {
    expectedRpId: currentRpId(),
    ...probeScope ? { requiredScope: probeScope } : {}
  });
  if (state.tamperNote === null)
    state.lastVerified = result;
  $("verify-output").innerHTML = renderVerifyResultHtml(result, performance.now() - t0, state.tamperNote, state.passkey?.mode);
  $("proof-json").value = JSON.stringify(state.activeProof, null, 2);
  refreshNarrowsLive();
  updateControls();
}
function loadPreset(id) {
  applyPresetToDom(presetById(id));
  refreshWysiwys();
  refreshNarrowsLive();
}
async function handleEnrol(mode) {
  try {
    setStatus("key-status", mode === "hardware" ? "Waiting for Touch ID / Security Key enrolment…" : "Generating ephemeral P-256 software key…");
    const signer = $("signer-name").value;
    const passkey = mode === "hardware" ? await enrolBrowserPasskey(signer, currentRpId()) : await enrolSimulatedKey(signer, currentRpId());
    state.passkey = passkey;
    state.activeHolder = await generateEphemeralHolderKey();
    setStatus("key-status", mode === "hardware" ? `Enrolled ES256 passkey (${passkey.credentialId.slice(0, 14)}…) · ${passkey.memberId}` : `Active Simulated Software Key (${passkey.credentialId.slice(0, 14)}…) · non-hardware demo mode`, mode === "simulated" ? "warn" : "ok");
    await refreshWysiwys();
    updateControls();
  } catch (err) {
    setStatus("key-status", errMsg(err), "err");
  }
}
async function handleSignRoot() {
  if (!state.passkey)
    return;
  try {
    state.activeHolder = await generateEphemeralHolderKey();
    await refreshWysiwys();
    if (!state.prepared)
      throw new Error("Root ceremony could not be prepared.");
    const isSim = state.passkey.mode === "simulated";
    setStatus("sign-status", isSim ? "Signing with Simulated Software Key…" : "Confirming WebAuthn passkey assertion (UP=1, UV=1)…");
    const proof = await signPreparedRoot(state.prepared, state.passkey);
    state.validProof = proof;
    state.activeProof = proof;
    state.tamperNote = null;
    edgePop.reset();
    setStatus("sign-status", isSim ? "Signed root mandate with Simulated Software Key (demo only)." : "Signed root mandate with hardware passkey (mandate-proof@1).", isSim ? "warn" : "ok");
    await verifyAndRenderActive();
  } catch (err) {
    setStatus("sign-status", errMsg(err), "err");
  }
}
async function handleAttenuate() {
  if (!state.validProof || !state.activeHolder)
    return;
  try {
    const childDepth = Math.max(0, Number($("child-depth").value));
    const childUses = Math.max(1, Number($("child-uses").value));
    const childTtl = Math.max(60, Number($("child-ttl").value) || 900);
    const nextHolder = await generateEphemeralHolderKey();
    const result = await attenuateOfflineProof(state.validProof, state.activeHolder.privateKey, {
      scopes: normalizeScopeLines($("child-scopes").value),
      max_depth: childDepth,
      max_uses: childUses,
      exp: Math.floor(Date.now() / 1000) + childTtl,
      cnf: { jwk: nextHolder.publicJwk }
    }, { expectedRpId: currentRpId() });
    if (!result.ok)
      return setStatus("attenuate-status", `Refused (${result.code}): ${result.detail}`, "err");
    state.validProof = result.proof;
    state.activeProof = result.proof;
    state.activeHolder = nextHolder;
    state.tamperNote = null;
    edgePop.reset();
    $("child-depth").value = String(Math.max(0, childDepth - 1));
    setStatus("attenuate-status", `Appended attenuated ES256 link #${result.proof.links.length} (parent_digest ${result.parentDigest.slice(0, 12)}…).`);
    await verifyAndRenderActive();
  } catch (err) {
    setStatus("attenuate-status", errMsg(err), "err");
  }
}
async function handleTamper(kind) {
  if (!state.validProof)
    return;
  try {
    const outcome = applyTamper(state.validProof, kind);
    state.activeProof = outcome.proof;
    state.tamperNote = `${outcome.summary} — expected refusal: ${outcome.expectedCode}`;
    await verifyAndRenderActive();
  } catch (err) {
    setStatus("tamper-status", errMsg(err), "err");
  }
}
async function handleEdgePop(scenario) {
  if (!state.validProof || !state.activeHolder)
    return;
  try {
    const preset = presetById($("preset-select").value);
    const outcome = await edgePop.run(scenario, {
      proof: state.validProof,
      holder: state.activeHolder,
      rpId: currentRpId(),
      targetUrl: $("edge-url").value.trim() || preset.edgeUrl,
      altPathUrl: preset.edgeAltPathUrl
    });
    $("edge-pop-output").innerHTML = renderEdgePopResultHtml(outcome);
  } catch (err) {
    setStatus("edge-pop-status", errMsg(err), "err");
  }
}
function wireEvents() {
  $("rp-id").value = defaultRpId();
  const select = $("preset-select");
  select.innerHTML = PLAYGROUND_PRESETS.map((p) => `<option value="${p.id}">${p.label} — ${p.latticeBadge}</option>`).join("");
  select.addEventListener("change", () => loadPreset(select.value));
  for (const id of ["root-scopes", "root-depth", "root-uses", "root-ttl"])
    $(id).addEventListener("input", () => void refreshWysiwys());
  for (const id of ["child-scopes", "child-depth", "child-uses", "child-ttl"])
    $(id).addEventListener("input", refreshNarrowsLive);
  $("probe-scope").addEventListener("input", () => void verifyAndRenderActive());
  $("btn-preset-narrow").addEventListener("click", () => {
    $("child-scopes").value = presetById(select.value).narrowedChildScopes.join(`
`);
    refreshNarrowsLive();
  });
  $("btn-preset-widen").addEventListener("click", () => {
    $("child-scopes").value = presetById(select.value).widenedChildScopes.join(`
`);
    refreshNarrowsLive();
  });
  $("btn-enrol").addEventListener("click", () => void handleEnrol("hardware"));
  $("btn-enrol-sim").addEventListener("click", () => void handleEnrol("simulated"));
  $("btn-sign").addEventListener("click", () => void handleSignRoot());
  $("btn-attenuate").addEventListener("click", () => void handleAttenuate());
  for (const [id, kind] of [["btn-tamper-scope", "scope-byte"], ["btn-tamper-sig", "signature-byte"], ["btn-tamper-uv", "clear-uv"], ["btn-tamper-link", "child-link-byte"]]) {
    $(id).addEventListener("click", () => void handleTamper(kind));
  }
  for (const [id, scenario] of [["btn-pop-ok", "authorized-get"], ["btn-pop-replay-path", "replay-diff-path"], ["btn-pop-no-key", "stolen-no-key"], ["btn-pop-tamper", "flip-pop-byte"], ["btn-pop-replay-jti", "replay-same-jti"]]) {
    $(id).addEventListener("click", () => void handleEdgePop(scenario));
  }
  $("btn-restore").addEventListener("click", () => {
    if (!state.validProof)
      return;
    state.activeProof = state.validProof;
    state.tamperNote = null;
    setStatus("tamper-status", "Restored untampered proof bundle.");
    verifyAndRenderActive();
  });
  $("btn-verify-raw").addEventListener("click", async () => {
    try {
      state.activeProof = JSON.parse($("proof-json").value);
      state.tamperNote = "Verifying custom edited JSON";
      await verifyAndRenderActive();
    } catch (err) {
      setStatus("tamper-status", errMsg(err), "err");
    }
  });
  $("btn-download").addEventListener("click", () => {
    if (!state.validProof)
      return;
    downloadProofBundle(state.validProof);
    setStatus("export-status", "Downloaded mandate-proof.json.");
  });
  $("btn-copy-json").addEventListener("click", async () => {
    if (!state.validProof)
      return;
    setStatus("export-status", `Copied proof bundle (${await copyProofBundle(state.validProof)} bytes).`);
  });
  $("btn-send-verifier").addEventListener("click", () => {
    if (!state.validProof)
      return;
    openInStandaloneVerifier(JSON.stringify(state.validProof, null, 2), currentRpId(), $("probe-scope").value.trim());
  });
  $("btn-standalone-verify").addEventListener("click", () => void runStandaloneVerify());
  $("tab-ceremony").addEventListener("click", () => switchPlaygroundTab("ceremony"));
  $("tab-verifier").addEventListener("click", () => switchPlaygroundTab("verifier"));
}
wireEvents();
loadPreset(PLAYGROUND_PRESETS[0].id);
updateControls();
