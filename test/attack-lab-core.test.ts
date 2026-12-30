import { describe, expect, test } from "bun:test";
import * as coreModule from "../public/mandate/attack-lab/core.js";
import scenarios from "../public/mandate/attack-lab/scenarios.json";

// The module is plain browser JS; loosen its inferred types for assertions.
const core: any = coreModule;

const cfg = { seeds: 1000, racers: 5, capPence: 10000, amountPence: 4000 };

describe("attack lab core", () => {
  // admits: the headline claim (baseline overspends fast, holds never do) is the page's whole point.
  test("baseline overspends within 20 seeds, hold ledger passes 1000/1000", () => {
    const b = core.runDst(core.naiveAdapter, { ...cfg, seeds: 20 });
    expect(b.failed).toBeGreaterThan(0);
    expect(b.counterexample.shrunk.length).toBeLessThan(b.counterexample.fullLength);
    const m = core.runDst(core.holdAdapter, cfg);
    expect(m.passed).toBe(1000);
  });

  // admits: seeds must reproduce byte-for-byte or shared counterexamples are meaningless.
  test("same seed gives same schedule and trace", () => {
    expect(core.makeSchedule(7, cfg)).toEqual(core.makeSchedule(7, cfg));
    expect(core.runDst(core.naiveAdapter, cfg).counterexample).toEqual(core.runDst(core.naiveAdapter, cfg).counterexample);
  });

  // admits: the page promises a sub-200ms replay; the budget lives in the shared scenario data.
  test("1000 seeds on both ledgers fit the shared budget", () => {
    const t = core.runDst(core.naiveAdapter, cfg).ms + core.runDst(core.holdAdapter, cfg).ms;
    expect(t).toBeLessThan(scenarios.dst.budgetMs);
  });

  // admits: every scenario id in the shared data must be runnable, and Mandate must block each attack.
  test("every shared scenario runs and Mandate blocks the attack, accepts the benign path", async () => {
    const signer = await core.softwareSigner();
    for (const s of scenarios.scenarios) {
      const hit = await core.runScenario(s.id, { signer, attack: true });
      expect(hit.mandate.outcome).toBe("BLOCKED");
      expect(hit.baseline.outcome).not.toBe("BLOCKED");
      const ok = await core.runScenario(s.id, { signer, attack: false });
      expect(ok.mandate.outcome).toBe("ACCEPTED");
      expect(ok.baseline.lostPence).toBeLessThanOrEqual(0);
    }
  });

  // admits: one flipped byte or a key swap must refuse; protects the fail-closed claim.
  test("tampered payload and wrong-key assertion refuse", async () => {
    const signer = await core.softwareSigner();
    const other = await core.softwareSigner();
    const root = await core.signRoot(signer, { scopes: ["a"], maxPence: 1, maxDepth: 1, exp: 9, constraints: {} }, 1);
    const bytes = new TextEncoder().encode(core.canon(root.payload));
    expect(await signer.verify(bytes, root.sig)).toBe(true);
    const bad = bytes.slice();
    bad[3] ^= 1;
    expect(await signer.verify(bad, root.sig)).toBe(false);
    expect(await other.verify(bytes, root.sig)).toBe(false);
  });

  // admits: DER-to-raw is the one hand-written parser on the passkey path; a bad strip breaks every real assertion.
  test("derToRaw handles short and padded integers", () => {
    const der = Uint8Array.from([0x30, 0x08, 0x02, 0x02, 0x00, 0x80, 0x02, 0x02, 0x01, 0x02]);
    const raw = core.derToRaw(der);
    expect(raw.length).toBe(64);
    expect(raw[31]).toBe(0x80);
    expect(raw[62]).toBe(1);
    expect(raw[63]).toBe(2);
  });
});

describe("shared concurrency-replay contract", () => {
  // admits: the injectable runner must keep the agreed attestation shape so the standalone runner can drop in.
  test("runMandateConcurrencyDst returns dst-attestation@1 for both modes", () => {
    const bad = core.runMandateConcurrencyDst({ seed: 1, count: 20, mode: "vulnerable-ap2" });
    expect(bad.schema).toBe("dst-attestation@1");
    expect(bad.status).toBe("fail");
    expect(bad.seedRange).toEqual({ start: 1, count: 20 });
    expect(bad.shrunkCounterexample.minimalSteps[0]).toMatchObject({ step: 1 });
    const repro = core.runMandateConcurrencyDst({ seed: bad.shrunkCounterexample.seed, count: 1, mode: "vulnerable-ap2" });
    expect(repro.status).toBe("fail");
    const good = core.runMandateConcurrencyDst({ seed: 1, count: 1000, mode: "mandate-hold" });
    expect(good).toMatchObject({ status: "pass", seedsRun: 1000 });
    expect(good.shrunkCounterexample).toBeUndefined();
  });
});

describe("fault model and pinned citations", () => {
  // admits: the schedule must exercise every fault the scenario names, and the baseline must trip each invariant, or the faults are decoration.
  test("all faults appear and the baseline breaks every invariant; the hold ledger passes", () => {
    const seen = new Set<string>();
    const broken = new Set<string>();
    for (let s = 1; s <= 1000; s++) {
      const events = core.makeSchedule(s, cfg);
      for (const e of events) if (e.fault) seen.add(e.fault);
      const v = core.replay(core.naiveAdapter, cfg, events);
      if (!v.ok) broken.add(v.invariant);
    }
    expect([...seen].sort()).toEqual([...scenarios.dst.faults].sort());
    expect([...broken].sort()).toEqual([...scenarios.dst.invariants].sort());
  });

  // admits: a shrunk trace must still break the invariant it started with, or the counterexample explains a different bug.
  test("shrinking preserves the violated invariant and names faults", () => {
    const r = core.runMandateConcurrencyDst({ seed: 1, count: 1000, mode: "vulnerable-ap2" });
    const cx = r.shrunkCounterexample;
    expect(cx.invariantViolated).toBe(scenarios.dst.invariants[0]);
    expect(core.runMandateConcurrencyDst({ seed: cx.seed, count: 1, mode: "vulnerable-ap2" }).shrunkCounterexample.invariantViolated).toBe(cx.invariantViolated);
  });

  // admits: the three spec contradictions found in review must not return; each is a claim about a pinned line.
  test("scenario claims match the pinned specs", () => {
    const by: any = Object.fromEntries(scenarios.scenarios.map((s: any) => [s.id, s]));
    const quotes = (id: string) => by[id].citations.map((c: any) => c.quote).join(" ");
    expect(by["unknown-constraint"].target).toContain("AP2 v0.2 is not affected");
    expect(quotes("unknown-constraint")).toContain("Any unknown Constraints MUST be treated as failing evaluation.");
    expect(by["multihop-cnf"].baselineClaim).not.toMatch(/bearer/i);
    expect(by["multihop-cnf"].concessions.join(" ")).toContain("ERC-7710");
    expect(by["llm-policed-spend"].target).toContain("not the protocol");
    for (const s of scenarios.scenarios) {
      for (const c of s.citations) expect(c.url).toContain(scenarios.pins[c.source.startsWith("AP2") ? "ap2" : "vi"].commit);
    }
  });
});
