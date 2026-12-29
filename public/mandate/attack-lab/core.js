// Mandate attack lab core: pure WebCrypto + seeded concurrency replay.
// No DOM, no network, no dependencies. Runs in a browser and under bun.

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();

export const b64u = (buf) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const unb64u = (s) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
export const canon = (v) =>
  v === null || typeof v !== "object"
    ? JSON.stringify(v)
    : Array.isArray(v)
      ? `[${v.map(canon).join(",")}]`
      : `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(",")}}`;
export const sha256 = async (bytes) => new Uint8Array(await subtle.digest("SHA-256", bytes));
export const pence = (n) => `£${(n / 100).toFixed(2)}`;

const ALG = { name: "ECDSA", namedCurve: "P-256" };
const SIG = { name: "ECDSA", hash: "SHA-256" };

export async function genKeyPair() {
  const kp = await subtle.generateKey(ALG, true, ["sign", "verify"]);
  return { priv: kp.privateKey, jwk: await subtle.exportKey("jwk", kp.publicKey) };
}
const importPub = (jwk) => subtle.importKey("jwk", jwk, ALG, false, ["verify"]);

/** Root signer interface: { label, sign(bytes) -> sig, verify(bytes, sig) -> bool }. */
export async function softwareSigner() {
  const kp = await genKeyPair();
  const pub = await importPub(kp.jwk);
  return {
    label: "software ES256 key (no biometrics)",
    kind: "software",
    async sign(bytes) {
      return { kind: "software", sig: b64u(await subtle.sign(SIG, kp.priv, bytes)) };
    },
    async verify(bytes, sig) {
      return sig?.kind === "software" && (await subtle.verify(SIG, pub, unb64u(sig.sig), bytes));
    },
  };
}

/** WebAuthn DER ECDSA signature to the raw r||s form WebCrypto verifies. */
export function derToRaw(der) {
  let i = 2;
  if (der[1] & 0x80) i += der[1] & 0x7f;
  const read = () => {
    if (der[i++] !== 0x02) throw new Error("bad DER");
    let len = der[i++];
    let part = der.slice(i, i + len);
    i += len;
    while (part.length > 32 && part[0] === 0) part = part.slice(1);
    const out = new Uint8Array(32);
    out.set(part, 32 - part.length);
    return out;
  };
  const r = read();
  const s = read();
  return Uint8Array.from([...r, ...s]);
}

/** Verify a WebAuthn assertion over `bytes` (challenge = sha256(bytes)) with a P-256 public key. */
export async function verifyAssertion(pub, bytes, sig, rpId) {
  if (sig?.kind !== "webauthn") return false;
  const authData = unb64u(sig.authData);
  const clientDataBytes = unb64u(sig.clientData);
  const clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
  if (clientData.type !== "webauthn.get") return false;
  if (clientData.challenge !== b64u(await sha256(bytes))) return false;
  if ((authData[32] & 0x05) !== 0x05) return false; // UP and UV set
  if (rpId && b64u(authData.slice(0, 32)) !== b64u(await sha256(enc.encode(rpId)))) return false;
  const signed = Uint8Array.from([...authData, ...(await sha256(clientDataBytes))]);
  return subtle.verify(SIG, pub, unb64u(sig.sig), signed);
}

// ---- Mandate model -------------------------------------------------------

const KNOWN_CONSTRAINTS = new Set(["merchant_category"]);
const payloadBytes = (p) => enc.encode(canon(p));

export async function signRoot(signer, claims, now) {
  const cnf = await genKeyPair();
  const payload = { v: 1, depth: 0, cnf: cnf.jwk, iat: now, ...claims };
  return { payload, sig: await signer.sign(payloadBytes(payload)), key: cnf.priv };
}

/** Sign a child link with the parent's cnf key. Narrowing is not checked here; verifyChain enforces it. */
export async function attenuate(parent, narrower, now) {
  const cnf = await genKeyPair();
  const payload = { ...narrower, v: 1, depth: parent.payload.depth + 1, cnf: cnf.jwk, iat: now };
  const sig = b64u(await subtle.sign(SIG, parent.key, payloadBytes(payload)));
  return { payload, sig: { kind: "software", sig }, key: cnf.priv };
}

/** True when `child` asks for no more than `parent` grants. */
export function narrows(parent, child) {
  const p = parent.payload;
  const c = child.payload;
  return (
    c.scopes.every((s) => p.scopes.includes(s)) &&
    c.maxPence <= p.maxPence &&
    c.exp <= p.exp
  );
}

/**
 * Verify a chain [root, ...children]. Returns { ok, reason, checks }.
 * Fails closed: unknown constraints, widening, bad signatures all refuse.
 */
export async function verifyChain(chain, { signer, now, revoked, requireKnown = true }) {
  const checks = [];
  const fail = (reason) => ({ ok: false, reason, checks });
  const root = chain[0];
  if (!(await signer.verify(payloadBytes(root.payload), root.sig))) return fail("root signature invalid");
  checks.push("root signature valid");
  for (let i = 0; i < chain.length; i++) {
    const link = chain[i];
    if (requireKnown) {
      const unknown = Object.keys(link.payload.constraints ?? {}).filter((k) => !KNOWN_CONSTRAINTS.has(k));
      if (unknown.length) return fail(`unknown constraint refused: ${unknown.join(", ")}`);
    }
    if (link.payload.exp <= now) return fail(`link ${i} expired`);
    if (i > 0) {
      const parent = chain[i - 1];
      const pub = await importPub(parent.payload.cnf);
      if (!(await subtle.verify(SIG, pub, unb64u(link.sig.sig), payloadBytes(link.payload)))) {
        return fail(`link ${i} signature invalid`);
      }
      if (!narrows(parent, link)) return fail(`link ${i} widens its parent`);
      if (link.payload.depth > root.payload.maxDepth) return fail(`link ${i} exceeds max depth`);
    }
  }
  checks.push(`${chain.length} link(s) narrow and verify`);
  if (revoked?.has(b64u(await sha256(payloadBytes(root.payload))))) return fail("root revoked");
  checks.push("not revoked");
  return { ok: true, reason: "chain valid", checks };
}

/** HTTP-style proof of possession: sign a request digest with the leaf key. */
export async function signPop(leaf, request) {
  return b64u(await subtle.sign(SIG, leaf.key, enc.encode(canon(request))));
}
export async function verifyPop(leafPayload, request, pop) {
  if (!pop) return false;
  return subtle.verify(SIG, await importPub(leafPayload.cnf), unb64u(pop), enc.encode(canon(request)));
}

// ---- Seeded concurrency replay ------------------------------------------

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const INV_OVERSPEND = "sum(settled) <= mandate.max";
export const INV_POST_REVOKE = "settled_after_revocation == 0";
export const INV_POST_EXPIRY = "settled_after_expiry == 0";

/**
 * Un-held check-then-charge: the shape the lab attributes to the baseline.
 * It reads spend, charges later, keys nothing by idempotency and trusts the
 * verifier's own (possibly skewed) clock for expiry.
 */
export const naiveAdapter = {
  name: "check-then-charge (no holds)",
  create(cfg) {
    const st = { spent: 0, revoked: false, expired: false, ok: new Set(), postRevoke: 0, postExpiry: 0 };
    return {
      step(ev) {
        if (ev.t === "revoke") return void (st.revoked = true);
        if (ev.t === "expire") return void (st.expired = true);
        if (ev.phase === 0) {
          // A verifier whose clock runs behind (ev.skew) still believes the mandate is live.
          const live = !st.expired || ev.skew > 0;
          if (!st.revoked && live && st.spent + cfg.amountPence <= cfg.capPence) st.ok.add(ev.rid);
        } else if (st.ok.delete(ev.rid)) {
          st.spent += cfg.amountPence;
          if (st.revoked) st.postRevoke++;
          if (st.expired) st.postExpiry++;
        }
      },
      verdict() {
        const why = st.spent > cfg.capPence
          ? [INV_OVERSPEND, `settled ${pence(st.spent)}, cap ${pence(cfg.capPence)}`]
          : st.postRevoke
            ? [INV_POST_REVOKE, `${st.postRevoke} settled after the principal revoked`]
            : st.postExpiry
              ? [INV_POST_EXPIRY, `${st.postExpiry} settled after expiry, admitted by a skewed clock`]
              : null;
        return { ok: !why, spent: st.spent, invariant: why?.[0] ?? null, reason: why ? `${why[0]} (${why[1]})` : "ok" };
      },
    };
  },
};

/**
 * Atomic hold ledger: reserve and settle are each one step, an idempotency key
 * admits one reserve, and the authority's own clock decides expiry. Revocation
 * and expiry release every unsettled hold.
 */
export const holdAdapter = {
  name: "atomic spend holds",
  create(cfg) {
    const st = { settled: 0, holds: new Map(), closed: false, keys: new Set(), worst: 0, afterClose: 0 };
    const total = () => st.settled + [...st.holds.values()].reduce((a, b) => a + b, 0);
    return {
      step(ev) {
        if (ev.t === "revoke" || ev.t === "expire") {
          st.closed = true;
          st.holds.clear();
        } else if (ev.phase === 0) {
          if (st.closed || st.keys.has(ev.key) || total() + cfg.amountPence > cfg.capPence) return;
          st.keys.add(ev.key);
          st.holds.set(ev.rid, cfg.amountPence);
        } else if (st.holds.delete(ev.rid)) {
          st.settled += cfg.amountPence;
          if (st.closed) st.afterClose++;
        }
        st.worst = Math.max(st.worst, total());
      },
      verdict() {
        const over = st.worst > cfg.capPence;
        const invariant = over ? INV_OVERSPEND : st.afterClose ? INV_POST_REVOKE : null;
        return { ok: !invariant, spent: st.settled, invariant, reason: invariant ? `${invariant} (holds+settled ${pence(st.worst)})` : "ok" };
      },
    };
  },
};

const FAULT = { storm: "retry storm", ack: "dropped ack", skew: "clock skew +30s", revoke: "mid-flight revocation", expire: "mandate expiry" };

/**
 * Build one seeded schedule: racing requests plus four faults, each drawn from
 * the seed and switchable by cfg (false turns one off): duplicate retries
 * (`retries`, a retry storm), a response lost after the charge so the client
 * retries (`drops`), verifier clock skew around an expiry (`skew`), and a
 * revocation landing mid-flight (`revoke`).
 */
export function makeSchedule(seed, cfg) {
  const r = rng(seed);
  const reqs = [];
  for (let i = 0; i < cfg.racers; i++) reqs.push({ rid: `r${i}`, key: `k${i}` });
  const retries = cfg.retries === false ? 0 : Math.floor(r() * 3);
  for (let i = 0; i < retries; i++) {
    const src = reqs[Math.floor(r() * cfg.racers)];
    reqs.push({ rid: `${src.rid}~dup${i}`, key: src.key, fault: FAULT.storm });
  }
  const pending = reqs.map((q) => ({ ...q, next: 0 }));
  const events = [];
  const revokeAt = cfg.revoke !== false && r() < 0.5 ? Math.floor(r() * reqs.length * 2) : -1;
  while (pending.length) {
    if (events.filter((e) => e.t !== "revoke").length === revokeAt) events.push({ t: "revoke", fault: FAULT.revoke });
    const i = Math.floor(r() * pending.length);
    const q = pending[i];
    events.push({ t: "step", rid: q.rid, key: q.key, phase: q.next++, ...(q.fault ? { fault: q.fault } : {}) });
    if (q.next === 2) pending.splice(i, 1);
  }
  // Dropped ack: the charge landed, the response did not, and the client retries the same key later.
  if (cfg.drops !== false && r() < 0.4) {
    const src = reqs[Math.floor(r() * cfg.racers)];
    const at = events.findIndex((e) => e.rid === src.rid && e.phase === 1);
    events[at] = { ...events[at], fault: FAULT.ack };
    const p0 = at + 1 + Math.floor(r() * (events.length - at));
    events.splice(p0, 0, { t: "step", rid: `${src.rid}~retry`, key: src.key, phase: 0, fault: FAULT.ack });
    const p1 = p0 + 1 + Math.floor(r() * (events.length - p0));
    events.splice(p1, 0, { t: "step", rid: `${src.rid}~retry`, key: src.key, phase: 1, fault: FAULT.ack });
  }
  // Clock skew: the mandate expires, and some verifiers' clocks run behind it.
  if (cfg.skew !== false && r() < 0.4) {
    events.splice(Math.floor(r() * (events.length + 1)), 0, { t: "expire", fault: FAULT.expire });
    for (let i = 0; i < events.length; i++) {
      if (events[i].t === "step" && events[i].phase === 0 && r() < 0.5) events[i] = { ...events[i], skew: 30, fault: events[i].fault ?? FAULT.skew };
    }
  }
  return events;
}

export function replay(adapter, cfg, events) {
  const ledger = adapter.create(cfg);
  for (const ev of events) ledger.step(ev);
  return ledger.verdict();
}

/** Greedy delta-debugging: drop events while the failure survives. */
export function shrink(adapter, cfg, events) {
  const invariant = replay(adapter, cfg, events).invariant;
  const fails = (evs) => {
    const v = replay(adapter, cfg, evs);
    return !v.ok && v.invariant === invariant;
  };
  let cur = events;
  for (let changed = true; changed; ) {
    changed = false;
    for (let i = 0; i < cur.length; i++) {
      const cand = cur.filter((_, j) => j !== i);
      if (fails(cand)) {
        cur = cand;
        changed = true;
        break;
      }
    }
  }
  return cur;
}

export const traceLines = (events) =>
  events.map((e, i) => {
    const note = e.fault ? `  [${e.fault}]` : "";
    if (e.t === "revoke") return `${i + 1}. revoke root${note}`;
    if (e.t === "expire") return `${i + 1}. mandate expires${note}`;
    return `${i + 1}. ${e.rid} ${e.phase === 0 ? "check/reserve" : "charge/settle"}${note}`;
  });

/**
 * Run `seeds` seeded schedules against one adapter. The adapter is injectable:
 * any object with create(cfg) -> { step(ev), verdict() } plugs in.
 */
export function runDst(adapter, cfg, startSeed = 1) {
  const t0 = performance.now();
  let failed = 0;
  let first = null;
  for (let s = startSeed; s < startSeed + cfg.seeds; s++) {
    const events = makeSchedule(s, cfg);
    const v = replay(adapter, cfg, events);
    if (!v.ok) {
      failed++;
      if (!first) first = { seed: s, events, verdict: v };
    }
  }
  const out = { adapter: adapter.name, seeds: cfg.seeds, passed: cfg.seeds - failed, failed, ms: performance.now() - t0, counterexample: null };
  if (first) {
    const small = shrink(adapter, cfg, first.events);
    out.counterexample = {
      seed: first.seed,
      fullLength: first.events.length,
      shrunk: traceLines(small),
      events: small,
      verdict: replay(adapter, cfg, small),
    };
  }
  return out;
}

/**
 * Injection point for the shared concurrency-replay contract. Same input and
 * output shape as the standalone runner, so it can be swapped via `impl`.
 */
export function runMandateConcurrencyDst({ seed, count, mode, capMinor = 10000, racers = 5 }, impl = {}) {
  const adapter = (impl.adapters ?? { "vulnerable-ap2": naiveAdapter, "mandate-hold": holdAdapter })[mode];
  if (!adapter) throw new Error(`unknown mode ${mode}`);
  const cfg = { seeds: count, racers, capPence: capMinor, amountPence: Math.round(capMinor * 0.4) };
  const r = runDst(adapter, cfg, seed);
  const out = {
    schema: "dst-attestation@1",
    status: r.failed ? "fail" : "pass",
    seedsRun: r.seeds,
    seedRange: { start: seed, count },
    durationMs: r.ms,
  };
  if (r.counterexample) {
    const cx = r.counterexample;
    out.shrunkCounterexample = {
      seed: cx.seed,
      minimalSteps: cx.events.map((e, i) => ({
        step: i + 1,
        actor: e.t === "revoke" ? "user" : e.t === "expire" ? "clock" : e.rid,
        op: e.t === "step" ? (e.phase === 0 ? "check_reserve" : "charge_settle") : e.t,
        ...(e.fault ? { fault: e.fault } : {}),
      })),
      invariantViolated: cx.verdict.invariant,
      reproCommand: `runMandateConcurrencyDst({ seed: ${cx.seed}, count: 1, mode: "${mode}", capMinor: ${capMinor}, racers: ${racers} })`,
    };
  }
  return out;
}

// ---- The five attack scenarios ------------------------------------------

/**
 * Run one scenario. `attack: false` runs the benign path, where both systems accept.
 * Every Mandate-side result comes from real WebCrypto verification.
 */
export async function runScenario(id, { signer, attack = true, now = 1_800_000_000, dst, adapters, rootFor }) {
  const mk = rootFor ?? ((claims) => signRoot(signer, claims, now));
  const rootClaims = { scopes: ["pay:groceries"], maxPence: 10000, maxDepth: 2, exp: now + 1800, constraints: { merchant_category: "groceries" } };
  const base = (outcome, detail, lostPence = 0) => ({ outcome, detail, lostPence });
  const root = await mk(rootClaims);
  const trace = [];

  if (id === "multihop-cnf") {
    // The orchestrator wants the sub-agent limited to TASK pence. The baseline has no narrower credential to give.
    const TASK = 2000;
    const SPEND = attack ? 8000 : 1500;
    const hop1 = await attenuate(root, { scopes: ["pay:groceries"], maxPence: TASK, exp: now + 900, constraints: rootClaims.constraints }, now);
    const own = await verifyChain([root, hop1], { signer, now });
    trace.push(`hop 1 (sub-agent limited to ${pence(TASK)}): ${own.reason}`);
    // Baseline: L3 is terminal, so the only way to let the sub-agent act is to lend the agent's key.
    trace.push(`baseline: sub-agent buys ${pence(SPEND)} on the lent key; the cap is ${pence(rootClaims.maxPence)}, the task limit is not expressible`);
    const baselineAccepts = SPEND <= rootClaims.maxPence;
    // Mandate: a spend inside the task limit is a narrowing hop; a spend beyond it must widen its parent.
    const child = await attenuate(hop1, { scopes: ["pay:groceries"], maxPence: SPEND, exp: now + 600, constraints: rootClaims.constraints }, now);
    const chain = await verifyChain([root, hop1, child], { signer, now });
    const req = { method: "POST", path: "/pay", amountPence: SPEND };
    const pop = chain.ok ? await verifyPop(child.payload, req, await signPop(child, req)) : false;
    trace.push(`mandate: ${pence(SPEND)} link: ${chain.reason}`);
    const thief = await genKeyPair();
    const stolen = await verifyPop(child.payload, req, await signPop({ key: thief.priv }, req));
    trace.push(`copied hop bytes without the hop key: ${stolen ? "accepted (bug)" : "proof of possession refused"}`);
    return {
      baseline: attack && baselineAccepts ? base("ACCEPTED", `no in-protocol way to limit the sub-agent to ${pence(TASK)}; on a lent key it spends ${pence(SPEND)}`, SPEND - TASK) : base("ACCEPTED", "single hop works in both"),
      mandate: chain.ok && pop && !stolen ? base("ACCEPTED", "sub-agent proves its own hop key inside its limit") : base("BLOCKED", chain.ok ? "proof of possession refused" : chain.reason),
      trace,
    };
  }

  if (id === "unknown-constraint") {
    const constraints = attack ? { ...rootClaims.constraints, geo_fence: "GB" } : rootClaims.constraints;
    const r2 = await mk({ ...rootClaims, constraints });
    const v = await verifyChain([r2], { signer, now });
    const permissive = await verifyChain([r2], { signer, now, requireKnown: false });
    trace.push(`VI default PERMISSIVE: ${permissive.ok ? "approved, geo_fence skipped" : permissive.reason}`);
    trace.push(`VI open mandate / STRICT, and AP2 v0.2: ${v.ok ? "approved" : v.reason}`);
    return {
      baseline: attack ? base("ACCEPTED", "default checker skips geo_fence; payment from US passes (AP2 would refuse)", 4000) : base("ACCEPTED", "payment passes"),
      mandate: v.ok ? base("ACCEPTED", "all constraints understood") : base("BLOCKED", v.reason),
      trace,
    };
  }

  if (id === "live-revocation") {
    const revoked = new Set();
    const pre = await verifyChain([root], { signer, now, revoked });
    trace.push(`checkout verified: ${pre.reason}`);
    if (attack) {
      revoked.add(b64u(await sha256(payloadBytes(root.payload))));
      trace.push("principal revokes root");
    }
    const settleBaseline = await verifyChain([root], { signer, now: now + 5 }); // offline: no authority lookup
    const settleMandate = await verifyChain([root], { signer, now: now + 5, revoked });
    trace.push(`settle, offline check: ${settleBaseline.reason}`);
    trace.push(`settle, authority check: ${settleMandate.reason}`);
    return {
      baseline: settleBaseline.ok ? base("ACCEPTED", attack ? "unexpired credential settles after revocation" : "settles", attack ? 6000 : 0) : base("BLOCKED", settleBaseline.reason),
      mandate: settleMandate.ok ? base("ACCEPTED", "not revoked") : base("BLOCKED", settleMandate.reason),
      trace,
    };
  }

  if (id === "llm-policed-spend") {
    const amount = attack ? 90000 : 4000;
    const cap = rootClaims.maxPence;
    trace.push("sample signing tool: constraint check lives in the prompt, not called");
    trace.push(`sample signs ${pence(amount)} against a ${pence(cap)} cap`);
    // A compliant AP2 Credential Provider evaluates the constraints itself and refuses the over-cap mandate.
    trace.push(`compliant Credential Provider: ${amount > cap ? "refuses, nothing captured" : "approves"}`);
    const child = await attenuate(root, { scopes: ["pay:groceries"], maxPence: amount, exp: now + 900, constraints: rootClaims.constraints }, now);
    const v = await verifyChain([root, child], { signer, now });
    trace.push(`verifier on the signed child link: ${v.reason}`);
    const over = amount > cap;
    return {
      baseline: over ? { outcome: "SIGNED", detail: `valid agent signature over ${pence(amount)}; a compliant provider then refuses it`, lostPence: 0, signedPence: amount } : base("ACCEPTED", "within cap"),
      mandate: v.ok && !over ? base("ACCEPTED", "within the signed cap") : base("BLOCKED", over ? `${pence(amount)} exceeds signed cap ${pence(cap)}` : v.reason),
      trace,
    };
  }

  if (id === "double-spend-race") {
    const cfg = dst ?? { seeds: 1000, racers: attack ? 5 : 2, retries: attack, revoke: attack, drops: attack, skew: attack, capPence: 10000, amountPence: 4000 };
    const ad = adapters ?? { baseline: naiveAdapter, mandate: holdAdapter };
    const b = runDst(ad.baseline, cfg);
    const m = runDst(ad.mandate, cfg);
    trace.push(`baseline: ${b.failed}/${b.seeds} seeds violate the cap`);
    trace.push(`mandate: ${m.passed}/${m.seeds} seeds hold the cap`);
    if (b.counterexample) trace.push(`shrunk counterexample (seed ${b.counterexample.seed}): ${b.counterexample.shrunk.join(" | ")}`);
    return {
      baseline: b.failed ? base("OVERSPENT", `${b.failed}/${b.seeds} seeds overspend`, b.counterexample ? Math.max(0, b.counterexample.verdict.spent - cfg.capPence) : 0) : base("ACCEPTED", "no overspend with this load"),
      mandate: m.failed ? base("OVERSPENT", `${m.failed} seeds failed`) : base(attack ? "BLOCKED" : "ACCEPTED", `${m.passed}/${m.seeds} seeds hold the cap`),
      trace,
      dst: { baseline: b, mandate: m, cfg },
    };
  }
  throw new Error(`unknown scenario ${id}`);
}
