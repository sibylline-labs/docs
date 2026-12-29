// Mandate attack lab UI. Wires the page when this module evaluates.
import * as core from "./core.js";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
};

const scenarios = await (await fetch(new URL("./scenarios.json", import.meta.url))).json();
const state = { signer: null, results: new Map(), enabled: new Set(scenarios.scenarios.map((s) => s.id)) };
const rootCache = new Map();

// Injectable replay adapters: swap these to run the same schedules against another ledger.
const adapters = { baseline: core.naiveAdapter, mandate: core.holdAdapter };
globalThis.MandateAttackLab = { core, adapters, scenarios };

function setStatus(id, msg, cls = "muted") {
  const n = $(id);
  n.textContent = msg;
  n.className = `status-msg ${cls}`;
}

// ---- Root key: Touch ID passkey or software key -----------------------------

async function enrolPasskey() {
  const rpId = location.hostname;
  const cred = await navigator.credentials.create({
    publicKey: {
      rp: { name: "Mandate Attack Lab", id: rpId },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "operator", displayName: "Operator" },
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      authenticatorSelection: { userVerification: "required", residentKey: "discouraged" },
      attestation: "none",
      timeout: 60000,
    },
  });
  const spki = cred.response.getPublicKey();
  const pub = await crypto.subtle.importKey("spki", spki, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  const credId = new Uint8Array(cred.rawId);
  return {
    kind: "passkey",
    label: "Touch ID / security-key passkey (UP=1, UV=1)",
    async sign(bytes) {
      const a = await navigator.credentials.get({
        publicKey: {
          challenge: await core.sha256(bytes),
          rpId,
          allowCredentials: [{ type: "public-key", id: credId }],
          userVerification: "required",
          timeout: 60000,
        },
      });
      return {
        kind: "webauthn",
        authData: core.b64u(a.response.authenticatorData),
        clientData: core.b64u(a.response.clientDataJSON),
        sig: core.b64u(core.derToRaw(new Uint8Array(a.response.signature))),
      };
    },
    verify: (bytes, sig) => core.verifyAssertion(pub, bytes, sig, rpId),
  };
}

function setSigner(signer) {
  state.signer = signer;
  rootCache.clear();
  $("key-badge").textContent = signer.kind === "passkey" ? "PASSKEY" : "SOFTWARE KEY";
  $("key-badge").className = `pill ${signer.kind === "passkey" ? "pill-ok" : "pill-warn"}`;
  setStatus("key-status", `Root signer: ${signer.label}. Held in page memory only; nothing is stored or sent.`);
  $("btn-sign-root").disabled = false;
}

$("btn-passkey").addEventListener("click", async () => {
  try {
    if (!window.PublicKeyCredential) throw new Error("WebAuthn is not available in this browser");
    setSigner(await enrolPasskey());
  } catch (e) {
    setStatus("key-status", `Passkey enrol failed: ${e.message}. Use the software key instead.`, "txt-err");
  }
});
$("btn-soft").addEventListener("click", async () => setSigner(await core.softwareSigner()));

const rootClaims = { scopes: ["pay:groceries"], maxPence: 10000, maxDepth: 2, exp: 1_800_001_800, constraints: { merchant_category: "groceries" } };
let signedRoot = null;
$("root-claims").textContent = JSON.stringify(rootClaims, null, 2);

$("btn-sign-root").addEventListener("click", async () => {
  try {
    signedRoot = await core.signRoot(state.signer, rootClaims, 1_800_000_000);
    const bytes = new TextEncoder().encode(core.canon(signedRoot.payload));
    const ok = await state.signer.verify(bytes, signedRoot.sig);
    const bad = bytes.slice();
    bad[bad.length >> 1] ^= 1;
    const tampered = await state.signer.verify(bad, signedRoot.sig);
    setStatus("sign-status", `Signed. Verify: ${ok ? "valid" : "INVALID"}. One flipped byte: ${tampered ? "STILL VALID (bug)" : "refused"}.`, ok && !tampered ? "txt-ok" : "txt-err");
    rootCache.set(core.canon(rootClaims), signedRoot);
  } catch (e) {
    setStatus("sign-status", `Signing failed: ${e.message}`, "txt-err");
  }
});

async function ensureSigner() {
  if (!state.signer) setSigner(await core.softwareSigner());
}
const rootFor = (claims) => {
  const k = core.canon(claims);
  if (!rootCache.has(k)) rootCache.set(k, core.signRoot(state.signer, claims, 1_800_000_000));
  return rootCache.get(k);
};

// ---- Scenarios ------------------------------------------------------------

const outcomeCell = (title, r, good) => {
  const box = el("div", "outcome");
  box.append(el("div", "label-cap", title));
  box.append(el("span", `pill ${r.outcome === "ACCEPTED" ? (good ? "pill-ok" : "pill-err") : r.outcome === "BLOCKED" ? "pill-ok" : "pill-err"}`, r.outcome));
  box.append(el("p", "small", r.detail));
  if (r.lostPence > 0) box.append(el("p", "small txt-err", `Lost: ${core.pence(r.lostPence)}`));
  if (r.signedPence > 0) box.append(el("p", "small txt-err", `Signed, not captured: ${core.pence(r.signedPence)}`));
  return box;
};

function renderRow(s, res) {
  const row = $(`row-${s.id}`);
  row.querySelectorAll(".outcomes, .trace").forEach((n) => n.remove());
  const attack = state.enabled.has(s.id);
  const outs = el("div", "outcomes");
  outs.append(outcomeCell(s.target ?? scenarios.baselineLabel, res.baseline, !attack));
  outs.append(outcomeCell(`Mandate (${state.signer.kind})`, res.mandate, true));
  row.append(outs, el("pre", "trace", res.trace.join("\n")));
}

async function runOne(s) {
  await ensureSigner();
  const res = await core.runScenario(s.id, { signer: state.signer, attack: state.enabled.has(s.id), rootFor, adapters });
  state.results.set(s.id, res);
  renderRow(s, res);
  if (res.dst) renderDst(res.dst);
  renderScore();
  return res;
}

function renderScore() {
  const attacked = scenarios.scenarios.filter((s) => state.enabled.has(s.id) && state.results.has(s.id));
  const blocked = attacked.filter((s) => state.results.get(s.id).mandate.outcome === "BLOCKED").length;
  const lost = attacked.reduce((a, s) => a + state.results.get(s.id).baseline.lostPence, 0);
  $("score").textContent = attacked.length ? `Mandate blocked ${blocked}/${attacked.length} attacks at £0.00. Baseline model lost ${core.pence(lost)}.` : "No attacks run yet.";
}

const list = $("scenario-list");
for (const s of scenarios.scenarios) {
  const row = el("div", "scenario");
  row.id = `row-${s.id}`;
  const cb = el("input");
  cb.type = "checkbox";
  cb.checked = true;
  cb.id = `toggle-${s.id}`;
  cb.setAttribute("aria-label", `Enable attack: ${s.title}`);
  cb.addEventListener("change", () => (cb.checked ? state.enabled.add(s.id) : state.enabled.delete(s.id)));
  const head = el("div");
  head.append(el("h3", "", s.title), el("p", "small muted", `Target: ${s.target}`), el("p", "small attack-text", s.attack), el("p", "small muted", `Baseline: ${s.baselineClaim}`), el("p", "small muted", `Mandate: ${s.mandateClaim}`));
  const run = el("button", "btn btn-ghost", "Run");
  run.type = "button";
  run.id = `run-${s.id}`;
  run.addEventListener("click", () => runOne(s));
  row.append(cb, head);
  const foot = el("div", "actions compact");
  foot.append(run);
  const con = el("div", "concession");
  con.append(el("p", "small", "Concessions"));
  const cl = el("ul", "small");
  for (const c of s.concessions) cl.append(el("li", "", c));
  con.append(cl, el("p", "small", "Pinned specification text"));
  const ql = el("ul", "small");
  for (const c of s.citations) {
    const li = el("li");
    const a = el("a", "", `${c.source} ${c.section}`);
    a.href = c.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    li.append(a, el("q", "", c.quote));
    ql.append(li);
  }
  con.append(ql);
  row.append(el("span"), foot, el("span"), con);
  list.append(row);
}

$("btn-run-all").addEventListener("click", async () => {
  for (const s of scenarios.scenarios) await runOne(s);
});

// ---- Seeded concurrency replay -------------------------------------------

function renderDst({ baseline: b, mandate: m, cfg }) {
  const budget = scenarios.dst.budgetMs;
  const total = b.ms + m.ms;
  $("dst-summary").textContent = `${cfg.seeds} seeds x 2 ledgers in ${total.toFixed(1)} ms (${total < budget ? "under" : "over"} ${budget} ms). Baseline: ${b.failed} failing. Mandate: ${m.passed}/${m.seeds} pass. Faults: ${scenarios.dst.faults.join(", ")}.`;
  $("dst-trace").textContent = b.counterexample
    ? `Shrunk counterexample, seed ${b.counterexample.seed} (${b.counterexample.fullLength} events down to ${b.counterexample.shrunk.length}):\n${b.counterexample.shrunk.join("\n")}\n=> ${b.counterexample.verdict.reason}`
    : "No counterexample at this load.";
}

$("btn-dst").addEventListener("click", () => {
  const cfg = {
    seeds: Math.max(1, Math.min(100000, Number($("dst-seeds").value) || 1000)),
    racers: Math.max(1, Math.min(16, Number($("dst-racers").value) || 5)),
    capPence: scenarios.dst.capPence,
    amountPence: scenarios.dst.amountPence,
  };
  const start = Math.max(1, Number($("dst-start").value) || 1);
  const b = core.runDst(adapters.baseline, cfg, start);
  const m = core.runDst(adapters.mandate, cfg, start);
  renderDst({ baseline: b, mandate: m, cfg });
});

$("btn-copy").addEventListener("click", async () => {
  const out = { schema: "mandate-attack-lab-run@1", signer: state.signer?.kind ?? null, results: Object.fromEntries([...state.results].map(([k, v]) => [k, { baseline: v.baseline, mandate: v.mandate }])) };
  await navigator.clipboard.writeText(JSON.stringify(out, null, 2));
  setStatus("copy-status", "Copied run results as JSON.", "txt-ok");
});

$("lab-ready").textContent = "ready";
