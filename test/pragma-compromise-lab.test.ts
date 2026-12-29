import { describe, expect, test } from "bun:test";
import { modelChecker, verdictFor } from "../src/lib/pragma-compromise-lab/checker";
import { CEILING, SCENARIOS } from "../src/lib/pragma-compromise-lab/scenarios";
import { runLab } from "../src/lib/dst-seed-lab/run";

describe("pragma compromise lab", () => {
  // admits: the page promises red on the vulnerable shape and green on the hardened one in under 50 ms; a rule that never fires or never clears would make the toggle decoration.
  test.each(SCENARIOS.map((s) => [s.id, s] as const))("%s flips red to green inside 50 ms", (_id, s) => {
    const red = verdictFor(modelChecker, s.vulnerable, s.rules);
    const green = verdictFor(modelChecker, s.hardened, s.rules);
    expect(red.findings.map((f) => f.rule)).toEqual([...s.rules]);
    expect(green.findings).toEqual([]);
    expect(red.ms).toBeLessThan(50);
    expect(green.ms).toBeLessThan(50);
  });

  // admits: the disclosures the page names must all have a scenario, or the page quietly drops one.
  test("every disclosure has a scenario and a ceiling row", () => {
    const products = new Set(SCENARIOS.map((s) => s.product.split(" ")[0]));
    for (const name of ["Lightdash", "PostHog", "Yotpo", "Drupal", "1Password", "Redis"]) expect(products.has(name)).toBe(true);
    expect(CEILING.length).toBe(6);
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
