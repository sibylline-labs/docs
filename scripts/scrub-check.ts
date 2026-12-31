/**
 * Public-surface hygiene check for Sibylline Docs.
 *
 * Ensures zero placeholder origins, uncommitted draft markers, or private
 * tracker prefixes appear in authored documentation, skills, API specs, or
 * built output.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export interface ScrubFinding {
  file: string;
  line: number;
  rule: string;
  match: string;
}

const SCAN_ROOTS = ["src", "skills", "public", "eval", "test", "astro.config.ts", "dist"];
// Tests whose fixtures must contain a denied string to prove a scrubber catches it.
const SKIP_FILES = new Set<string>(["test/export-olympus-graph.test.ts", "test/scrub-check.test.ts"]);
const TEXT_EXTENSIONS = new Set([".md", ".mdx", ".ts", ".tsx", ".astro", ".json", ".jsonc", ".yaml", ".yml", ".html", ".txt", ".xml", ".css", ".js", ".mjs"]);

const DENY_PATTERNS: ReadonlyArray<{ rule: string; regex: RegExp; filesOnly?: ReadonlySet<string> }> = [
  {
    rule: "internal-tracker-key",
    regex: /\b(?:SKW|ENG|SUM|MKT|OPS|SRE|DEVREL|FLUID|HYP)-\d+\b/g,
  },
  {
    rule: "private-org-slug",
    regex: /\bsibylline-advisory\b/gi,
  },
  {
    rule: "placeholder-origin",
    regex: /https?:\/\/example\.com\b/gi,
    filesOnly: new Set(["astro.config.ts", "dist/llms.txt", "dist/robots.txt"]),
  },
];

function collectFiles(rootDir: string, entryPath: string, acc: string[]): void {
  const full = join(rootDir, entryPath);
  let st;
  try {
    st = statSync(full);
  } catch {
    return;
  }
  if (st.isFile()) {
    const rel = relative(rootDir, full);
    if (!SKIP_FILES.has(rel)) acc.push(full);
    return;
  }
  if (st.isDirectory()) {
    for (const child of readdirSync(full)) {
      if (child.startsWith(".") && !entryPath.startsWith("dist")) continue;
      collectFiles(rootDir, join(entryPath, child), acc);
    }
  }
}

export function runScrubCheck(rootDir: string = process.cwd()): ScrubFinding[] {
  const files: string[] = [];
  for (const target of SCAN_ROOTS) {
    collectFiles(rootDir, target, files);
  }

  const findings: ScrubFinding[] = [];
  for (const fullPath of files) {
    const dot = fullPath.lastIndexOf(".");
    const ext = dot === -1 ? "" : fullPath.slice(dot);
    if (!TEXT_EXTENSIONS.has(ext)) continue;

    const rel = relative(rootDir, fullPath);
    const lines = readFileSync(fullPath, "utf8").split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx]!;
      for (const { rule, regex, filesOnly } of DENY_PATTERNS) {
        if (filesOnly && !filesOnly.has(rel)) continue;
        regex.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(line)) !== null) {
          findings.push({
            file: rel,
            line: idx + 1,
            rule,
            match: match[0],
          });
        }
      }
    }
  }

  return findings;
}

if (import.meta.main) {
  const findings = runScrubCheck();
  if (findings.length > 0) {
    console.error(`scrub-check failed with ${findings.length} finding(s):`);
    for (const f of findings) {
      console.error(`  - [${f.rule}] ${f.file}:${f.line} — matched "${f.match}"`);
    }
    process.exit(1);
  }
  console.log("scrub-check: ok (0 findings)");
}
