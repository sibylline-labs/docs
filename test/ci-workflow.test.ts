import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

const FORK_SAFE_SIB_RUNNER =
  "${{ (github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository) && 'sib-4vcpu' || 'ubuntu-latest' }}";

describe("CI workflows", () => {
  // admits: boundary-io: an untrusted fork PR must never land on a self-hosted runner, and OIDC publish stays on hosted ubuntu-latest.
  test("every job uses hosted ubuntu-latest or the fork-safe sib-4vcpu expression", () => {
    const dir = ".github/workflows";
    const files = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const workflow = readFileSync(`${dir}/${file}`, "utf8");
      const runners = [...workflow.matchAll(/^\s*runs-on:\s*(.+)$/gm)].map((m) => m[1]!.trim());
      expect(runners.length).toBeGreaterThan(0);
      for (const runner of runners) {
        if (file === "publish-skills.yml") expect(runner).toBe("ubuntu-latest");
        else expect([FORK_SAFE_SIB_RUNNER, "ubuntu-latest"]).toContain(runner);
      }
    }
  });

  // admits: boundary-io: an unpinned action in the one job holding `id-token: write` could mint the publish token.
  test("the publish workflow pins every action and runs only in the public repository", () => {
    const workflow = readFileSync(".github/workflows/publish-skills.yml", "utf8");
    for (const [, ref] of workflow.matchAll(/uses:\s*\S+@(\S+)/g)) expect(ref).toMatch(/^[0-9a-f]{40}$/);
    expect(workflow).toContain("if: github.repository == 'sibylline-labs/docs'");
  });
});
