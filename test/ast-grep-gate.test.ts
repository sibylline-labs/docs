import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { undocumentedIgnores } from "../scripts/ci";

const REPO = join(import.meta.dir, "..");
const VERIFY = "crypto.subtle.verify(alg, key, sig, data);\n";
const FAKE = 'import "@sibylline-labs/mandate/testing";\n';
const DIRECTIVE = "// ast-grep-ignore: no-hand-rolled-crypto -- the SDK takes a JWK and the browser returns SPKI\n";

const PLANTED: Record<string, string> = {
  "public/mandate/foo.js": VERIFY,
  "public/mandate/playground/other.js": VERIFY,
  "public/mandate/playground/playground.js": VERIFY,
  "public/lab.html": `<script>${VERIFY}</script>\n`,
  "src/lib/foo.ts": VERIFY,
  "src/lib/view.tsx": VERIFY,
  "src/lib/fake.ts": FAKE,
  "src/lib/allowed.ts": DIRECTIVE + VERIFY + VERIFY,
  "src/pages/lab.astro": `---\n${FAKE}---\n<p>Lab</p>\n`,
  "scripts/tool.ts": VERIFY,
};

let root = "";
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "ast-grep-gate-"));
  for (const entry of ["sgconfig.yml", "ast-grep"]) cpSync(join(REPO, entry), join(root, entry), { recursive: true });
  for (const [file, text] of Object.entries(PLANTED)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("ast-grep gate", () => {
  // admits: boundary-io: rule tests ignore `files`, `ignores` and `languageGlobs`, so only a scan of real paths shows a rule scoped off the deployed tree.
  test("the repository config flags planted files and spares the SDK bundle", () => {
    const scan = Bun.spawnSync([join(REPO, "node_modules/.bin/ast-grep"), "scan", "--json=compact"], { cwd: root });
    const hits = JSON.parse(scan.stdout.toString()) as { file: string; ruleId: string; range: { start: { line: number } } }[];
    expect(hits.map((hit) => `${hit.file}:${hit.range.start.line + 1} ${hit.ruleId}`).sort()).toEqual([
      "public/lab.html:1 no-unsafe-lab-markup",
      "public/mandate/foo.js:1 no-hand-rolled-crypto",
      "public/mandate/playground/other.js:1 no-hand-rolled-crypto",
      "src/lib/allowed.ts:3 no-hand-rolled-crypto",
      "src/lib/fake.ts:1 no-testing-import",
      "src/lib/foo.ts:1 no-hand-rolled-crypto",
      "src/lib/view.tsx:1 no-hand-rolled-crypto",
      "src/pages/lab.astro:1 no-unsafe-lab-markup",
    ]);
    expect(scan.exitCode).toBe(1);
  });

  // admits: algorithmic: the matcher branches on the directive's form, and a bare directive hides itself from every lint rule.
  test("an ignore directive needs a rule id and a reason", () => {
    const bad = [
      "src/a.ts:1:// ast-grep-ignore",
      "src/a.ts:2:call(); // ast-grep-ignore",
      "src/a.ts:3:// ast-grep-ignore: no-hand-rolled-crypto",
      "src/a.ts:4:// ast-grep-ignore: no-hand-rolled-crypto -- ok",
      "src/a.ts:5:// ast-grep-ignore -- the SDK has no import for this key",
    ];
    const good = [`src/a.ts:6:${DIRECTIVE.trimEnd()}`, "src/a.ts:7:// ast-grep-ignore: rule-a, rule-b -- one reason for both rules", ""];
    expect(undocumentedIgnores([...bad, ...good])).toEqual(bad);
  });
});
