import { describe, expect, test } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { runLab } from "../src/lib/dst-seed-lab/run";
import { checkHandler } from "../src/lib/dst-seed-lab/pragma-check";

describe("dst seed lab", () => {
  // admits: the page promises an unfixed failure that shrinks and a fixed 1000/1000 pass inside the budget; both ride the real kernel.
  test.each(["mandate", "pragma"] as const)("%s: unfixed fails with a shrunk trace, fixed passes 1000 seeds under 200ms", (kind) => {
    const bad = runLab(kind, false, 1, 1000).report;
    expect(bad.status).toBe("fail");
    expect(bad.shrunkCounterexample?.minimalSteps.length).toBeGreaterThan(0);
    expect(bad.shrunkCounterexample?.reproCommand).toContain(`DST_SEED=${bad.shrunkCounterexample?.seed}`);
    const good = runLab(kind, true, 1, 1000);
    expect(good.report.seedsRun).toBe(1000);
    expect(good.report.status).toBe("pass");
    expect(good.wallMs).toBeLessThan(200);
  });

  // admits: the Pragma panel must flip with the fix, or the "both turn green" claim is decoration.
  test("pragma verdict flags the unfixed ordering and clears with the fix", () => {
    expect(checkHandler(false).findings).toEqual(["acme-orders: arch-order-violated"]);
    expect(checkHandler(true).findings).toEqual([]);
  });

  // admits: a deployed page must never import a testing export; this pins the neutral specifier.
  test("widget sources import no testing subpath", () => {
    const dir = join(import.meta.dir, "../src/lib/dst-seed-lab");
    for (const f of readdirSync(dir)) expect(readFileSync(join(dir, f), "utf8")).not.toMatch(/hera\/testing/);
    expect(readFileSync(join(import.meta.dir, "../src/components/DstSeedLab.astro"), "utf8")).not.toMatch(/hera\/testing/);
  });
});
