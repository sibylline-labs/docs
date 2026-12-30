import { describe, expect, test } from "bun:test";
import { verifyVirtualWorkflows } from "@sibylline-labs/pragma/browser";
import { check, warm } from "../src/lib/pragma-compromise-lab/checker";
import { CEILING } from "../src/lib/pragma-compromise-lab/ceiling";
import { SCENARIOS } from "../src/lib/pragma-compromise-lab/scenarios";
import { runLab } from "../src/lib/dst-seed-lab/run";

describe("pragma compromise lab", () => {
  warm(SCENARIOS);

  // admits: the page promises exactly the expected finding on the vulnerable model and none on the hardened one, from Pragma's own verifier; a rule that never fires or never clears would make the toggle decoration.
  test.each(SCENARIOS.map((s) => [s.id, s] as const))("%s: only the expected finding before the fix, none after", (_id, s) => {
    const red = check(s.vulnerable);
    const green = check(s.hardened);
    expect(red.findings.map((f) => f.rule)).toEqual([s.expect]);
    expect(green.findings).toEqual([]);
  });

  // admits: the page must carry the same nine scenarios and eight ceiling rows as the command line lab, or the two drift apart.
  test("covers every disclosure with a primary source link", () => {
    expect(SCENARIOS.length).toBe(9);
    expect(CEILING.length).toBe(8);
    for (const name of ["Lightdash", "PostHog", "Yotpo", "Drupal", "1Password", "Redis"]) expect(SCENARIOS.some((s) => s.team === name)).toBe(true);
    for (const s of SCENARIOS) for (const src of s.sources) expect(src.url).toMatch(/^https:\/\//);
  });

  // admits: Yotpo's pull requests must not be presented as the cause of its breach, which its notice does not claim.
  test("Yotpo scenarios say they are pull requests and not linked to the breach", () => {
    const yotpo = SCENARIOS.filter((s) => s.team === "Yotpo");
    expect(yotpo.length).toBe(2);
    for (const s of yotpo) expect(s.model).toContain("does not link");
    expect(yotpo.map((s) => s.sources[0].label).join(" ")).not.toMatch(/issue/i);
  });

  // admits: the Redis attacker's toJSON(secrets) form is invisible to the workflow check today; the page says so, and this fails if the check starts seeing it, so the copy gets updated.
  test("the workflow check does not see toJSON(secrets), and the page says so", () => {
    const wf = `on:\n  push:\n    branches: ["**"]\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo '\${{ toJSON(secrets) }}'\n`;
    expect(verifyVirtualWorkflows({ ".github/workflows/x.yml": wf })).toEqual([]);
    expect(SCENARIOS.find((s) => s.id === "redis-branch-secrets")!.ends).toContain("toJSON(secrets)");
  });

  // admits: the two new replays must fail unfixed and pass fixed, or the embedded lab shows nothing.
  test.each(["oracle", "canary"] as const)("%s replay: unfixed fails and shrinks, fixed passes 1000 seeds", (kind) => {
    const bad = runLab(kind, false, 1, 1000).report;
    expect(bad.status).toBe("fail");
    expect(bad.shrunkCounterexample?.minimalSteps.length).toBeGreaterThan(0);
    const good = runLab(kind, true, 1, 1000);
    expect(good.report.status).toBe("pass");
    expect(good.report.seedsRun).toBe(1000);
  });
});
