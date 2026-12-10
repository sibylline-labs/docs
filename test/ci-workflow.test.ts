import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

describe("CI workflows", () => {
  test("every job in every workflow runs on a hosted GitHub runner", () => {
    const dir = ".github/workflows";
    const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const workflow = readFileSync(`${dir}/${file}`, "utf8");
      const runners = [...workflow.matchAll(/^\s*runs-on:\s*(\S+)/gm)].map((m) => m[1]);
      expect(runners.length).toBeGreaterThan(0);
      for (const runner of runners) expect(runner).toBe("ubuntu-latest");
    }
  });

  // admits: boundary-io: an unpinned action in the one job holding `id-token: write` could mint the publish token.
  test("the publish workflow pins every action and runs only in the public repository", () => {
    const workflow = readFileSync(".github/workflows/publish-skills.yml", "utf8");
    for (const [, ref] of workflow.matchAll(/uses:\s*\S+@(\S+)/g)) expect(ref).toMatch(/^[0-9a-f]{40}$/);
    expect(workflow).toContain("if: github.repository == 'sibylline-labs/docs'");
  });
});
