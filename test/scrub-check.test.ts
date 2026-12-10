import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runScrubCheck } from "../scripts/scrub-check";

describe("Public documentation hygiene gate", () => {
  test("authored docs, skills, and OpenAPI specs pass hygiene check", () => {
    const findings = runScrubCheck();
    expect(findings).toEqual([]);
  });

  test("flags placeholder origins and internal tracker keys in built dist/ output", () => {
    const root = mkdtempSync(join(process.cwd(), "data-scrub-"));
    try {
      mkdirSync(join(root, "dist", ".well-known"), { recursive: true });
      writeFileSync(join(root, "dist", "llms.txt"), "see https://example.com\n");
      writeFileSync(join(root, "dist", ".well-known", "x.json"), '{"ref":"ENG-9999"}\n');
      const files = runScrubCheck(root).map((f) => f.file).sort();
      expect(files).toContain("dist/llms.txt");
      expect(files).toContain("dist/.well-known/x.json");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
