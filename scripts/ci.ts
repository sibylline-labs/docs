/**
 * The one verification pipeline: `bun scripts/ci.ts [--all | --only <gate,...> | --skip <gate,...> | --list | --help]`.
 * `.github/workflows/ci.yml` runs all gates through it.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

type Env = Record<string, string | undefined>;

export interface GateOutput {
  readonly exitCode: number;
  readonly text: string;
}

interface Context {
  readonly root: string;
  readonly env: Env;
}

function run({ root, env }: Context, cmd: readonly string[], cwd = root): Promise<GateOutput> {
  const [program, ...args] = cmd;
  if (!program) return Promise.resolve({ exitCode: 127, text: "empty command\n" });
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    const child = spawn(program, args, { cwd, env: { ...env, NO_COLOR: "1" }, stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.on("error", (error) => {
      resolve({ exitCode: 127, text: `${program}: not runnable (${error.message})\n` });
    });
    child.on("close", (code, signal) => {
      const text = Buffer.concat(chunks).toString("utf8");
      resolve({ exitCode: code ?? (signal ? 1 : 0), text });
    });
  });
}

async function runCheckCli(ctx: Context): Promise<GateOutput> {
  const erisDir = ctx.env.ERIS_PUBLIC_DIR || join(ctx.root, ".eris-public");
  if (!existsSync(erisDir)) {
    if (ctx.env.GITHUB_ACTIONS === "true") {
      return { exitCode: 1, text: `check-cli: missing required directory ${erisDir}\n` };
    }
    return {
      exitCode: 0,
      text: `check-cli: skipped (${erisDir} not present; set ERIS_PUBLIC_DIR or check out sibylline-labs/eris into .eris-public to run locally)\n`,
    };
  }
  return run(ctx, [process.execPath, "run", "check:cli", "--", "--eris-dir", erisDir]);
}

const DOCUMENTED_IGNORE = /ast-grep-ignore: [a-z][a-z-]*(?:, [a-z][a-z-]*)* -- \S.{9}/;

/** The lines that carry an `ast-grep-ignore` directive with no rule id or no reason after ` -- `. */
export function undocumentedIgnores(lines: readonly string[]): readonly string[] {
  return lines.filter((line) => line.includes("ast-grep-ignore") && !DOCUMENTED_IGNORE.test(line));
}

async function runAstGrep(ctx: Context): Promise<GateOutput> {
  const lint = await run(ctx, [process.execPath, "run", "lint:ast-grep"]);
  // A bare directive also hides itself from every rule, so the directives are read as text.
  const grep = await run(ctx, ["git", "grep", "--untracked", "-n", "ast-grep-ignore", "--", "src", "public", ":!*.mdx"]);
  if (grep.exitCode > 1) return { exitCode: 1, text: lint.text + grep.text };
  const undocumented = undocumentedIgnores(grep.text.split("\n"));
  const problems = undocumented.map((line) => `ast-grep: write 'ast-grep-ignore: <rule-id> -- <reason>' at ${line}\n`);
  return { exitCode: lint.exitCode || (problems.length > 0 ? 1 : 0), text: lint.text + problems.join("") };
}

const GATES = {
  scrub: (ctx) => run(ctx, [process.execPath, "run", "scrub"]),
  "audit-docs": (ctx) => run(ctx, [process.execPath, "run", "audit:docs", "--", "--check"]),
  "check-cli": (ctx) => runCheckCli(ctx),
  test: (ctx) => run(ctx, [process.execPath, "run", "test"]),
  typecheck: (ctx) => run(ctx, [process.execPath, "run", "typecheck"]),
  "ast-grep": (ctx) => runAstGrep(ctx),
  "pragma-lint": (ctx) => run(ctx, [process.execPath, "run", "lint:pragma"]),
  build: (ctx) => run(ctx, [process.execPath, "run", "build"]),
  "check-nimbus": (ctx) => run(ctx, [process.execPath, "run", "check:nimbus"]),
  "scrub-dist": (ctx) => run(ctx, [process.execPath, "run", "scrub"]),
} satisfies Record<string, (ctx: Context) => Promise<GateOutput>>;

export type CiGateName = keyof typeof GATES;
export const ALL_CI_GATES = Object.keys(GATES) as readonly CiGateName[];
/** `test` asserts sub-200ms replay budgets (avoid CPU contention with `typecheck`), and `build` writes `dist/` for `check-nimbus` and `scrub-dist`. */
const SERIAL: readonly CiGateName[] = ["test", "build", "check-nimbus", "scrub-dist"];

export type ParsedCiArgs =
  | { readonly ok: true; readonly mode: "all" | "only" | "skip" | "list" | "help"; readonly gates: readonly CiGateName[] }
  | { readonly ok: false; readonly error: string };

const USAGE = "usage: bun scripts/ci.ts [--all | --only <gate,...> | --skip <gate,...> | --list | --help]";

export function parseCiArgs(argv: readonly string[]): ParsedCiArgs {
  if (argv.length === 0 || (argv.length === 1 && argv[0] === "--all")) {
    return { ok: true, mode: "all", gates: ALL_CI_GATES };
  }
  if (argv.length === 1 && argv[0] === "--list") {
    return { ok: true, mode: "list", gates: ALL_CI_GATES };
  }
  if (argv.length === 1 && (argv[0] === "--help" || argv[0] === "-h")) {
    return { ok: true, mode: "help", gates: ALL_CI_GATES };
  }
  const [flag, value, ...rest] = argv.length === 1 ? (argv[0] ?? "").split(/=(.*)/s, 2) : argv;
  if ((flag !== "--only" && flag !== "--skip") || !value || rest.length > 0) {
    return { ok: false, error: USAGE };
  }
  const names = value.split(",").map((name) => name.trim());
  const unknown = names.filter((name) => !(ALL_CI_GATES as readonly string[]).includes(name));
  if (unknown.length > 0) {
    return { ok: false, error: `unknown gate ${unknown.map((name) => `'${name}'`).join(", ")} (expected: ${ALL_CI_GATES.join(", ")})` };
  }
  const mode = flag === "--only" ? "only" : "skip";
  const gates = ALL_CI_GATES.filter((gate) => names.includes(gate) === (mode === "only"));
  return gates.length > 0 ? { ok: true, mode, gates } : { ok: false, error: "no gate left to run" };
}

const gitStatus = (root: string): string => spawnSync("git", ["status", "--porcelain", "-uall"], { cwd: root, encoding: "utf8" }).stdout;

async function runPipeline(gates: readonly CiGateName[], ctx: Context): Promise<number> {
  const before = gitStatus(ctx.root);
  const started = performance.now();
  const failed: CiGateName[] = [];
  const seconds = (since: number): string => `${((performance.now() - since) / 1000).toFixed(2)}s`;
  const runGate = async (gate: CiGateName): Promise<void> => {
    const start = performance.now();
    const { exitCode, text } = await GATES[gate](ctx);
    if (exitCode !== 0) failed.push(gate);
    console.log(`\n━━━ ${gate} (${exitCode === 0 ? "pass" : `FAIL exit=${exitCode}`}, ${seconds(start)})\n${text.trimEnd()}`);
  };
  await Promise.all(gates.filter((gate) => !SERIAL.includes(gate)).map(runGate));
  for (const gate of gates.filter((gate) => SERIAL.includes(gate))) await runGate(gate);

  const dirtied = gitStatus(ctx.root) !== before;
  if (dirtied) console.log("\nci: a gate changed the working tree");
  const notRun = ALL_CI_GATES.filter((gate) => !gates.includes(gate));
  if (notRun.length > 0) console.log(`\nci: not run: ${notRun.join(", ")}`);
  const ok = failed.length === 0 && !dirtied;
  console.log(`\nci: ${ok ? "PASSED" : "FAILED"} (${gates.length} gate(s) in ${seconds(started)}${failed.length > 0 ? `; failed: ${failed.join(", ")}` : ""})`);
  return ok ? 0 : 1;
}

async function main(argv: readonly string[]): Promise<number> {
  const parsed = parseCiArgs(argv);
  if (!parsed.ok) {
    console.error(`ci: ${parsed.error}`);
    return 2;
  }
  if (parsed.mode === "list") {
    console.log(ALL_CI_GATES.join("\n"));
    return 0;
  }
  if (parsed.mode === "help") {
    console.log(`${USAGE}\n\ngates:\n${ALL_CI_GATES.map((gate) => `  - ${gate}${SERIAL.includes(gate) ? " (serial)" : ""}`).join("\n")}`);
    return 0;
  }
  return runPipeline(parsed.gates, { root: join(dirname(fileURLToPath(import.meta.url)), ".."), env: process.env });
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
