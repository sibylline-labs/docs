/**
 * Public CLI contract gate for Sibylline Docs.
 *
 * Extracts every `eris` CLI invocation from fenced shell blocks (including
 * indented/titled fences, tilde fences, and nested shell fences inside
 * 4-backtick markdown/text blocks), JSX `<CopyPrompt text="..." />` attributes,
 * and inline backtick spans across authored docs (`src/content/docs/`),
 * bundled skills (`skills/`) and `public/setup.md`, then validates every verb, subcommand, and flag
 * against the authoritative `eris-docs/1` registry emitted by
 * `sibylline-labs/eris` (`bun --no-env-file src/main.ts docs --json`).
 *
 * Exit codes:
 *   0 — all documented CLI commands match the public `sibylline-labs/eris` registry
 *   1 — one or more unknown commands, subcommands, or flags were found
 *   2 — configuration or registry load failure (fail-closed)
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";

export interface ErisFlagSpec {
  readonly name: string;
  readonly alias?: string;
  readonly summary?: string;
}

export interface ErisSubcommandSummary {
  readonly name: string;
  readonly summary?: string;
}

export interface ErisHelpEntry {
  readonly schema: string;
  readonly path: string;
  readonly usage: string;
  readonly summary?: string;
  readonly commands?: ReadonlyArray<ErisSubcommandSummary>;
  readonly flags?: ReadonlyArray<ErisFlagSpec>;
}

export interface ErisDocsPayload {
  readonly schema: string;
  readonly version?: string;
  readonly commands: ReadonlyArray<ErisHelpEntry>;
}

export interface CommandNode {
  readonly path: string;
  readonly usage: string;
  readonly subcommands: ReadonlySet<string>;
  readonly isPureGroup: boolean;
  readonly flags: ReadonlySet<string>;
}

export interface PublicCliRegistry {
  readonly globalFlags: ReadonlySet<string>;
  readonly commands: ReadonlyMap<string, CommandNode>;
  readonly source: string;
}

export interface ExtractedInvocation {
  readonly file: string;
  readonly line: number;
  readonly raw: string;
  readonly sourceKind: "shell-fence" | "inline-code" | "copy-prompt";
  readonly tokens: ReadonlyArray<ShellToken>;
}

export interface ShellToken {
  readonly value: string;
  readonly quoted: boolean;
}

export interface CliContractFinding {
  readonly file: string;
  readonly line: number;
  readonly rule: "unknown-command" | "unknown-subcommand" | "unknown-flag";
  readonly command: string;
  readonly token: string;
  readonly detail: string;
}

export interface LoadRegistryOptions {
  readonly rootDir?: string;
  readonly erisDir?: string;
  readonly registryFile?: string;
}

export interface CheckOptions extends LoadRegistryOptions {
  readonly scanRoots?: ReadonlyArray<string>;
  readonly registry?: PublicCliRegistry;
}

const DEFAULT_SCAN_ROOTS: ReadonlyArray<string> = ["src/content/docs", "skills", "public/setup.md"];
const DOC_EXTENSIONS = new Set([".md", ".mdx"]);
const SHELL_LANGS = new Set(["sh", "bash", "shell", "zsh", "console"]);
const RECURSIVE_FENCE_LANGS = new Set(["markdown", "md", "mdx", "text", "txt", "prompt"]);
const RUNNER_PREFIXES = new Set(["npx", "bunx", "pnpx", "env"]);
const SHELL_PREFIX_WORDS = new Set(["if", "elif", "while", "until", "then", "do", "else", "!", "time", "exec", "command", "nohup"]);
const ENV_ASSIGN_RE = /^[A-Za-z_][A-Za-z0-9_]*=/;
const PUBLIC_PKG_RE = /^@sibylline-labs\/eris(?:@[^/\s]+)?$/;
const REDIRECT_STANDALONE_RE = /^(?:\d*>>?|\d*<&?|\d*>&|<<<?|&>>?)$/;
const REDIRECT_ATTACHED_RE = /^(?:\d*>>?\S+|\d*<&?\d+|\d*>&\d+|&>>?\S+)$/;
const IGNORE_MARKER_RE = /(?:\/\*|<!--)\s*cli-check-ignore:/;
const IGNORE_COMMENT_ONLY_RE = /^\s*(?:\{\/\*\s*cli-check-ignore:.*?\*\/\}|<!--\s*cli-check-ignore:.*?-->)\s*$/;
const GLOBAL_VALUE_FLAGS = new Set(["--output"]);

/**
 * Extract opt-in distribution flags (e.g. `RELEASE_UPDATE_ROW`'s `--check`, `--to`)
 * directly from `sibylline-labs/eris/src/cli/commands/update/opt-in.ts` so compiled-binary
 * docs stay tied to source without hardcoding flag names here.
 */
function readOptInUpdateFlags(erisDir: string): Array<string> {
  const optInPath = join(erisDir, "src", "cli", "commands", "update", "opt-in.ts");
  if (!existsSync(optInPath)) return [];
  const text = readFileSync(optInPath, "utf8");
  const blockMatch = text.match(/export const RELEASE_UPDATE_ROW\s*=\s*\{([\s\S]*?)\}\s*as const/);
  if (!blockMatch) return [];
  const block = blockMatch[1] ?? "";
  const flags: Array<string> = [];
  for (const m of block.matchAll(/\b(?:name|alias)\s*:\s*"(--?[a-zA-Z0-9][a-zA-Z0-9-]*)"/g)) {
    const flag = m[1];
    if (flag) flags.push(flag);
  }
  return flags;
}

export function buildRegistry(
  payload: unknown,
  source: string,
  extraFlags?: ReadonlyMap<string, ReadonlyArray<string>>,
): PublicCliRegistry {
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("schema" in payload) ||
    (payload as { schema: unknown }).schema !== "eris-docs/1" ||
    !("commands" in payload) ||
    !Array.isArray((payload as { commands: unknown }).commands)
  ) {
    throw new Error(`Invalid eris-docs/1 payload from ${source}`);
  }

  const docs = payload as ErisDocsPayload;
  if (docs.commands.length === 0) {
    throw new Error(`Empty command list in eris-docs/1 payload from ${source}`);
  }

  const rootEntry = docs.commands.find((c) => c.path === "");
  if (!rootEntry) {
    throw new Error(`Missing root ("") command entry in eris-docs/1 payload from ${source}`);
  }

  const globalFlags = new Set<string>();
  for (const f of rootEntry.flags ?? []) {
    globalFlags.add(f.name);
    if (f.alias) globalFlags.add(f.alias);
  }

  const commands = new Map<string, CommandNode>();
  for (const entry of docs.commands) {
    const subcommands = new Set<string>((entry.commands ?? []).map((s) => s.name));
    const isPureGroup = entry.path === "" ? true : subcommands.size > 0 && /\s<command>$/.test(entry.usage);
    const flags = new Set<string>(globalFlags);
    for (const f of entry.flags ?? []) {
      flags.add(f.name);
      if (f.alias) flags.add(f.alias);
    }
    const extras = extraFlags?.get(entry.path);
    if (extras) {
      for (const f of extras) flags.add(f);
    }
    commands.set(entry.path, {
      path: entry.path,
      usage: entry.usage,
      subcommands,
      isPureGroup,
      flags,
    });
  }

  return { globalFlags, commands, source };
}

function hasErisMain(dir: string): boolean {
  return existsSync(join(dir, "src", "main.ts"));
}

export function resolveErisPublicDir(rootDir: string, explicitDir?: string): string {
  const checked: Array<string> = [];

  if (explicitDir && explicitDir.trim().length > 0) {
    const resolved = resolve(rootDir, explicitDir);
    if (hasErisMain(resolved)) return resolved;
    throw new Error(`Explicit --eris-dir does not contain src/main.ts: ${resolved}`);
  }

  const envDir = process.env.ERIS_PUBLIC_DIR;
  if (envDir && envDir.trim().length > 0) {
    const resolved = resolve(rootDir, envDir);
    if (hasErisMain(resolved)) return resolved;
    throw new Error(`ERIS_PUBLIC_DIR does not contain src/main.ts: ${resolved}`);
  }

  const candidates: Array<string> = [
    resolve(rootDir, ".eris-public"),
    resolve(rootDir, "..", "eris-public"),
  ];

  // Worktrees live under <repo>/.claude/worktrees/<name>; resolve via git common dir so sibling ../eris-public is found.
  const gitCommon = spawnSync("git", ["rev-parse", "--git-common-dir"], {
    cwd: rootDir,
    encoding: "utf8",
  });
  if (gitCommon.status === 0) {
    const commonDir = gitCommon.stdout.trim();
    if (commonDir.length > 0) {
      candidates.push(resolve(rootDir, commonDir, "..", "..", "eris-public"));
    }
  }

  for (const candidate of candidates) {
    if (checked.includes(candidate)) continue;
    checked.push(candidate);
    if (hasErisMain(candidate)) return candidate;
  }

  throw new Error(
    `Could not locate public sibylline-labs/eris checkout (checked: ${checked.join(", ")}). ` +
      `Pass --eris-dir <path>, set ERIS_PUBLIC_DIR, or pass --registry <eris-docs.json>.`,
  );
}

export function loadPublicRegistry(options: LoadRegistryOptions = {}): PublicCliRegistry {
  const rootDir = resolve(options.rootDir ?? process.cwd());

  if (options.registryFile) {
    const regPath = resolve(rootDir, options.registryFile);
    let raw: string;
    try {
      raw = readFileSync(regPath, "utf8");
    } catch (err) {
      throw new Error(`Failed to read registry file ${regPath}: ${String(err)}`);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw new Error(`Invalid JSON in registry file ${regPath}: ${String(err)}`);
    }
    return buildRegistry(parsed, regPath);
  }

  const erisDir = resolveErisPublicDir(rootDir, options.erisDir);
  const mainPath = join(erisDir, "src", "main.ts");
  const proc = spawnSync("bun", ["--no-env-file", mainPath, "docs", "--json"], {
    cwd: erisDir,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });

  if (proc.error) {
    throw new Error(`Failed to spawn bun for ${mainPath}: ${proc.error.message}`);
  }
  if (proc.status !== 0) {
    const errText = (proc.stderr || proc.stdout || "").trim();
    throw new Error(`'bun --no-env-file ${mainPath} docs --json' exited ${proc.status}: ${errText}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(proc.stdout);
  } catch (err) {
    throw new Error(`Failed to parse JSON from '${mainPath} docs --json': ${String(err)}`);
  }

  const extraFlags = new Map<string, Array<string>>();
  const updateOptIn = readOptInUpdateFlags(erisDir);
  if (updateOptIn.length > 0) {
    extraFlags.set("update", updateOptIn);
  }

  return buildRegistry(parsed, erisDir, extraFlags);
}

/**
 * Extract balanced `$(...)`, `<(...)`, and `>(...)` subshell expressions so commands
 * embedded inside command/process substitutions are validated too.
 */
function extractSubshells(commandLine: string): Array<string> {
  const subshells: Array<string> = [];
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < commandLine.length; i++) {
    const ch = commandLine[i]!;
    if (quote === "'") {
      if (ch === "'") quote = null;
      continue;
    }
    if (ch === "\\" && quote === '"' && i + 1 < commandLine.length) {
      i++;
      continue;
    }
    if (ch === '"') {
      quote = quote === '"' ? null : '"';
      continue;
    }
    if (quote === null && ch === "'") {
      quote = "'";
      continue;
    }
    const next = commandLine[i + 1];
    const isSub = (ch === "$" && next === "(") || (quote === null && (ch === "<" || ch === ">") && next === "(");
    if (!isSub) continue;

    let depth = 1;
    let innerQuote: "'" | '"' | null = null;
    let j = i + 2;
    for (; j < commandLine.length && depth > 0; j++) {
      const c = commandLine[j]!;
      if (innerQuote !== null) {
        if (c === "\\" && innerQuote === '"' && j + 1 < commandLine.length) {
          j++;
          continue;
        }
        if (c === innerQuote) innerQuote = null;
        continue;
      }
      if (c === "'" || c === '"') {
        innerQuote = c;
        continue;
      }
      if (c === "(") depth++;
      else if (c === ")") depth--;
    }
    if (depth === 0) {
      const inner = commandLine.slice(i + 2, j - 1).trim();
      if (inner.length > 0) {
        subshells.push(inner);
        for (const nested of extractSubshells(inner)) subshells.push(nested);
      }
      i = j - 1;
    }
  }
  return subshells;
}

/**
 * Split a shell line on `;`, `&&`, `||`, and shell pipes `|`.
 *
 * Distinguishes synopsis alternations (`eris loop resume <ref> | --all`,
 * `eris org delete (--confirm <w> | --export)`) from shell pipelines (`eris whoami | jq .`):
 * - Inside `(...)` or `[...]` or `<...>`, `|` is always synopsis alternation.
 * - A bare `|` followed by a flag (`-`), bracket (`[`, `(`), or placeholder (`<`) is synopsis
 *   alternation and stays within the same invocation so the RHS flags are validated against
 *   the preceding `eris` command.
 */
function splitShellSegments(commandLine: string, treatPipeAsSynopsis: boolean): Array<string> {
  const segments: Array<string> = [];
  let cur = "";
  let quote: "'" | '"' | null = null;
  let parenDepth = 0;
  let bracketDepth = 0;
  let angleDepth = 0;

  for (let i = 0; i < commandLine.length; i++) {
    const ch = commandLine[i]!;
    if (quote !== null) {
      if (ch === "\\" && quote === '"' && i + 1 < commandLine.length) {
        cur += ch + commandLine[++i]!;
        continue;
      }
      if (ch === quote) quote = null;
      cur += ch;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === "#" && (i === 0 || /\s/.test(commandLine[i - 1]!))) {
      break;
    }
    if (ch === "(") {
      parenDepth++;
      cur += ch;
      continue;
    }
    if (ch === ")" && parenDepth > 0) {
      parenDepth--;
      cur += ch;
      continue;
    }
    if (ch === "[") {
      bracketDepth++;
      cur += ch;
      continue;
    }
    if (ch === "]" && bracketDepth > 0) {
      bracketDepth--;
      cur += ch;
      continue;
    }
    if (ch === "<" && commandLine[i + 1] !== undefined && /[A-Za-z_]/.test(commandLine[i + 1]!)) {
      angleDepth++;
      cur += ch;
      continue;
    }
    if (ch === ">" && angleDepth > 0) {
      angleDepth--;
      cur += ch;
      continue;
    }

    if (parenDepth === 0 && bracketDepth === 0 && angleDepth === 0) {
      if (ch === ";") {
        if (cur.trim().length > 0) segments.push(cur.trim());
        cur = "";
        continue;
      }
      if (ch === "&" && commandLine[i + 1] === "&") {
        i++;
        if (cur.trim().length > 0) segments.push(cur.trim());
        cur = "";
        continue;
      }
      if (ch === "|" && commandLine[i + 1] === "|") {
        i++;
        if (cur.trim().length > 0) segments.push(cur.trim());
        cur = "";
        continue;
      }
      if (ch === "|") {
        const afterPipe = commandLine.slice(i + 1).trimStart();
        const looksLikeSynopsisRhs =
          afterPipe.startsWith("-") ||
          afterPipe.startsWith("[") ||
          afterPipe.startsWith("(") ||
          afterPipe.startsWith("<");
        const looksLikeShellPipe = /^(?:eris|npx|bunx|pnpx|jq|gh|grep|rg|sed|awk|tee|head|tail|wc|cat|sort|cut|xargs)\b/.test(
          afterPipe,
        );
        if (looksLikeSynopsisRhs || (treatPipeAsSynopsis && !looksLikeShellPipe)) {
          cur += " | ";
          continue;
        }
        if (cur.trim().length > 0) segments.push(cur.trim());
        cur = "";
        continue;
      }
    }

    cur += ch;
  }
  if (cur.trim().length > 0) segments.push(cur.trim());
  return segments;
}

function tokenizeShell(segment: string): Array<ShellToken> {
  const tokens: Array<ShellToken> = [];
  let cur = "";
  let quote: "'" | '"' | null = null;
  let hasToken = false;
  let wasQuoted = false;

  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i]!;
    if (quote !== null) {
      if (ch === "\\" && quote === '"' && i + 1 < segment.length) {
        cur += segment[++i]!;
        continue;
      }
      if (ch === quote) {
        quote = null;
        continue;
      }
      cur += ch;
      hasToken = true;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      hasToken = true;
      wasQuoted = true;
      continue;
    }
    if (/\s/.test(ch)) {
      if (hasToken) {
        tokens.push({ value: cur, quoted: wasQuoted });
        cur = "";
        hasToken = false;
        wasQuoted = false;
      }
      continue;
    }
    cur += ch;
    hasToken = true;
  }
  if (hasToken) tokens.push({ value: cur, quoted: wasQuoted });
  return tokens;
}

function isErisBinaryToken(token: ShellToken): boolean {
  if (token.quoted) return false;
  const v = token.value;
  return v === "eris" || v === "./eris" || PUBLIC_PKG_RE.test(v);
}

function extractInvocationFromSegment(
  file: string,
  line: number,
  seg: string,
  sourceKind: ExtractedInvocation["sourceKind"],
): ExtractedInvocation | null {
  const toks = tokenizeShell(seg);
  let idx = 0;

  while (
    idx < toks.length &&
    !toks[idx]!.quoted &&
    (SHELL_PREFIX_WORDS.has(toks[idx]!.value) ||
      ENV_ASSIGN_RE.test(toks[idx]!.value) ||
      RUNNER_PREFIXES.has(toks[idx]!.value))
  ) {
    const cur = toks[idx]!.value;
    idx++;
    if (cur === "npx" || cur === "bunx" || cur === "pnpx") {
      while (idx < toks.length && !toks[idx]!.quoted && toks[idx]!.value.startsWith("-")) {
        const runnerFlag = toks[idx]!.value;
        idx++;
        if ((runnerFlag === "-p" || runnerFlag === "--package") && idx < toks.length) idx++;
      }
    }
  }

  if (idx < toks.length && !toks[idx]!.quoted && (toks[idx]!.value === "bun" || toks[idx]!.value === "node")) {
    const next = toks[idx + 1];
    if (next && !next.quoted && (next.value === "run" || next.value === "--no-env-file")) {
      idx += 2;
    }
  }

  const head = toks[idx];
  if (!head || !isErisBinaryToken(head)) return null;

  return {
    file,
    line,
    raw: seg,
    sourceKind,
    tokens: toks.slice(idx + 1),
  };
}

function collectFromCommandLine(
  file: string,
  line: number,
  rawLine: string,
  sourceKind: ExtractedInvocation["sourceKind"],
  acc: Array<ExtractedInvocation>,
): void {
  const stripped = rawLine.trim().replace(/^\$\s+/, "");
  if (stripped.length === 0 || stripped.startsWith("#")) return;

  const candidates = [stripped, ...extractSubshells(stripped)];
  const treatPipeAsSynopsis = sourceKind !== "shell-fence";
  for (const candidate of candidates) {
    for (const seg of splitShellSegments(candidate, treatPipeAsSynopsis)) {
      const inv = extractInvocationFromSegment(file, line, seg, sourceKind);
      if (inv) acc.push(inv);
    }
  }
}

function extractInlineBacktickSpans(line: string): Array<string> {
  const spans: Array<string> = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] !== "`") {
      i++;
      continue;
    }
    let tickCount = 0;
    while (i + tickCount < line.length && line[i + tickCount] === "`") tickCount++;
    const delim = "`".repeat(tickCount);
    const start = i + tickCount;
    const end = line.indexOf(delim, start);
    if (end === -1) break;
    // Unescape Markdown table escaped pipes (`\|` -> `|`) inside inline code spans.
    spans.push(line.slice(start, end).replace(/\\\|/g, "|").trim());
    i = end + tickCount;
  }
  return spans;
}

/**
 * Extract commands from `<CopyPrompt text="..." />` JSX attributes:
 * 1. Backticked `` `...` `` spans inside `text`
 * 2. Bare `npx|bunx|pnpx ... @sibylline-labs/eris...` invocations
 * 3. Bare `run|execute|invoke eris ...` invocations
 */
function extractFromCopyPromptLine(file: string, lineNo: number, line: string, acc: Array<ExtractedInvocation>): void {
  for (const m of line.matchAll(/<CopyPrompt\b[^>]*\btext=(?:"([^"]*)"|'([^']*)')/g)) {
    const text = m[1] ?? m[2] ?? "";
    if (text.length === 0) continue;

    for (const span of extractInlineBacktickSpans(text)) {
      collectFromCommandLine(file, lineNo, span, "copy-prompt", acc);
    }

    // Strip backticked regions before scanning bare un-backticked prompt commands so they aren't double-counted.
    const unbackticked = text.replace(/`[^`]*`/g, " ");

    for (const pkgMatch of unbackticked.matchAll(
      /\b(?:npx|bunx|pnpx)\s+(?:-[A-Za-z0-9-]+\s+)*@sibylline-labs\/eris(?:@[^\s,;.)"']+)?(?:\s+[^,.;")]+)?/g,
    )) {
      collectFromCommandLine(file, lineNo, pkgMatch[0].trim(), "copy-prompt", acc);
    }

    for (const runMatch of unbackticked.matchAll(/\b(?:run|execute|invoke)\s+(eris\s+[^,.;")]+)/gi)) {
      const cmd = runMatch[1]?.trim();
      if (cmd) collectFromCommandLine(file, lineNo, cmd, "copy-prompt", acc);
    }
  }
}

function extractLines(
  fileRel: string,
  lines: ReadonlyArray<string>,
  lineOffset: number,
  acc: Array<ExtractedInvocation>,
): void {
  let i = 0;
  let inFrontmatter = lineOffset === 0 && lines[0]?.trim() === "---";
  if (inFrontmatter) {
    i = 1;
    while (i < lines.length && lines[i]!.trim() !== "---") i++;
    i++;
  }

  let inMermaidPre = false;

  while (i < lines.length) {
    const line = lines[i]!;
    const lineNo = lineOffset + i + 1;
    const trimmed = line.trim();

    if (!inMermaidPre && trimmed.startsWith("<pre class=\"mermaid\"")) {
      if (!trimmed.includes("</pre>")) inMermaidPre = true;
      i++;
      continue;
    }
    if (inMermaidPre) {
      if (trimmed.includes("</pre>")) inMermaidPre = false;
      i++;
      continue;
    }

    // Match opening fence (indented or column-0, 3+ backticks or 3+ tildes, optional metadata like title="...").
    const fenceOpen = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
    if (fenceOpen) {
      const fenceChars = fenceOpen[1]!;
      const fenceChar = fenceChars[0]!;
      const fenceLen = fenceChars.length;
      const info = (fenceOpen[2] ?? "").trim();
      const lang = (info.split(/\s+/)[0] ?? "").toLowerCase();

      const closeRe = new RegExp(`^\\s*${fenceChar === "`" ? "`" : "~"}{${fenceLen},}\\s*$`);
      const blockStart = i + 1;
      let blockEnd = lines.length;
      for (let j = blockStart; j < lines.length; j++) {
        if (closeRe.test(lines[j]!)) {
          blockEnd = j;
          break;
        }
      }

      if (SHELL_LANGS.has(lang)) {
        let joined = "";
        let startLineNo = lineOffset + blockStart + 1;
        for (let j = blockStart; j < blockEnd; j++) {
          const raw = lines[j]!;
          if (joined.length === 0) startLineNo = lineOffset + j + 1;
          const rtrimmed = raw.trimEnd();
          if (rtrimmed.endsWith("\\")) {
            joined += `${rtrimmed.slice(0, -1)} `;
          } else {
            collectFromCommandLine(fileRel, startLineNo, `${joined}${raw}`, "shell-fence", acc);
            joined = "";
          }
        }
        if (joined.length > 0) {
          collectFromCommandLine(fileRel, startLineNo, joined, "shell-fence", acc);
        }
      } else if (RECURSIVE_FENCE_LANGS.has(lang)) {
        // Recursively inspect markdown/text fences (handles 4-backtick outer fences containing ```sh blocks or inline `eris ...` spans).
        extractLines(fileRel, lines.slice(blockStart, blockEnd), lineOffset + blockStart, acc);
      }

      i = blockEnd + 1;
      continue;
    }

    const prevLine = i > 0 ? lines[i - 1]! : "";
    const ignored = IGNORE_MARKER_RE.test(line) || IGNORE_COMMENT_ONLY_RE.test(prevLine);

    if (!ignored) {
      if (line.includes("<CopyPrompt")) {
        extractFromCopyPromptLine(fileRel, lineNo, line, acc);
      } else {
        for (const span of extractInlineBacktickSpans(line)) {
          collectFromCommandLine(fileRel, lineNo, span, "inline-code", acc);
        }
      }
    }

    i++;
  }
}

export function extractErisInvocations(fileRel: string, content: string): Array<ExtractedInvocation> {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const acc: Array<ExtractedInvocation> = [];
  extractLines(fileRel, lines, 0, acc);
  return acc;
}

/**
 * Normalize unquoted synopsis tokens by peeling outer `[...]`, `(...)`, and trailing `...`,
 * and splitting tightly coupled flag alternations (`--log|--test-run|--e2e`).
 */
function normalizeTokens(tokens: ReadonlyArray<ShellToken>): Array<ShellToken> {
  const out: Array<ShellToken> = [];

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!;
    if (tok.quoted) {
      out.push(tok);
      continue;
    }

    const raw = tok.value;
    if (raw === "--") {
      out.push(tok);
      continue;
    }

    // Shell I/O redirections (`< result.md`, `> out.json`, `2>&1`, `</dev/null`).
    if (REDIRECT_STANDALONE_RE.test(raw)) {
      const next = tokens[i + 1];
      if (next && !next.quoted && next.value.startsWith("{")) {
        // Inline JSON stdin synopsis (e.g. `eris doctrine effect < {"contract": "surfaces", ...}`) — stop parsing flags.
        break;
      }
      i++; // Skip the target filename / placeholder token.
      continue;
    }
    if (REDIRECT_ATTACHED_RE.test(raw)) {
      continue;
    }

    // Peel outer synopsis delimiters (`[`, `(`, `]`, `)`, trailing `...`).
    const cleaned = raw.replace(/^[[(]+/, "").replace(/(?:\.\.\.|[\])])+$/, "");
    if (cleaned.length === 0 || cleaned === "...") continue;
    if (cleaned === "|") {
      out.push({ value: "|", quoted: false });
      continue;
    }

    // Split tightly joined flag alternations like `--log|--test-run|--e2e` (while leaving `<a|b>` intact).
    if (cleaned.startsWith("-") && cleaned.includes("|") && !cleaned.includes("<")) {
      for (const part of cleaned.split("|")) {
        const trimmed = part.replace(/^[[(]+/, "").replace(/(?:\.\.\.|[\])])+$/, "");
        if (trimmed.length > 0) out.push({ value: trimmed, quoted: false });
      }
      continue;
    }

    out.push({ value: cleaned, quoted: false });
  }

  return out;
}

function parseWordAlternation(tokenValue: string): Array<string> | null {
  if (!tokenValue.includes("|")) return null;
  const inner =
    tokenValue.startsWith("<") && tokenValue.endsWith(">") ? tokenValue.slice(1, -1) : tokenValue;
  const arms = inner.split("|").map((s) => s.trim());
  if (arms.length < 2) return null;
  if (arms.every((a) => /^[a-z][a-z0-9-]*$/.test(a))) return arms;
  return null;
}

function isPlaceholderToken(value: string): boolean {
  return value.startsWith("<") || value.endsWith(">") || value.startsWith("$");
}

function formatCommandLabel(nodes: ReadonlyArray<CommandNode>): string {
  const first = nodes[0];
  if (!first) return "eris";
  if (nodes.length === 1) return first.path.length === 0 ? "eris" : `eris ${first.path}`;
  return `eris ${first.path.split(" ").slice(0, -1).join(" ")} <${nodes.map((n) => n.path.split(" ").at(-1)).join("|")}>`.replace(/\s+/g, " ").trim();
}

export function validateInvocations(
  invocations: ReadonlyArray<ExtractedInvocation>,
  registry: PublicCliRegistry,
): Array<CliContractFinding> {
  const findings: Array<CliContractFinding> = [];
  const rootNode = registry.commands.get("");
  if (!rootNode) return findings;

  for (const inv of invocations) {
    const tokens = normalizeTokens(inv.tokens);
    let activeNodes: Array<CommandNode> = [rootNode];
    let pathLocked = false;
    let genericPlaceholder = false;
    let failedCommandResolution = false;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i]!;

      if (!tok.quoted && tok.value === "--") break;
      if (!tok.quoted && tok.value === "|") continue;

      // Flags (unquoted `--...` or `-...`, excluding bare `-` and negative numbers like `-1`).
      if (!tok.quoted && tok.value.startsWith("-") && tok.value.length > 1 && !/^-\d/.test(tok.value)) {
        const flagTokens: Array<string> = [];
        if (tok.value.startsWith("--")) {
          const eq = tok.value.indexOf("=");
          flagTokens.push(eq === -1 ? tok.value : tok.value.slice(0, eq));
        } else {
          // Bundled short-flag cluster (`-hz` -> `-h`, `-z`).
          for (const ch of tok.value.slice(1)) flagTokens.push(`-${ch}`);
        }

        const isPureGlobal = flagTokens.every((f) => registry.globalFlags.has(f));
        if (!isPureGlobal) {
          pathLocked = true;
        }

        for (const flag of flagTokens) {
          if (genericPlaceholder) {
            if (!registry.globalFlags.has(flag)) continue;
            continue;
          }
          const rejectedBy = activeNodes.find((n) => !n.flags.has(flag));
          if (rejectedBy) {
            const cmdLabel = rejectedBy.path.length === 0 ? "eris" : `eris ${rejectedBy.path}`;
            findings.push({
              file: inv.file,
              line: inv.line,
              rule: "unknown-flag",
              command: cmdLabel,
              token: flag,
              detail: `unknown flag '${flag}' on '${cmdLabel}' (from: ${inv.raw})`,
            });
          }
        }

        // Skip value token of a global value-taking flag (e.g. `eris --output json org webhooks`)
        // so command-path resolution still descends into `org webhooks`.
        if (!pathLocked && flagTokens.length === 1 && GLOBAL_VALUE_FLAGS.has(flagTokens[0]!) && !tok.value.includes("=")) {
          const next = tokens[i + 1];
          if (next && !next.value.startsWith("-")) i++;
        }
        continue;
      }

      if (pathLocked || genericPlaceholder) continue;

      // Command-path resolution (only while active nodes have subcommands).
      if (tok.quoted) {
        if (activeNodes.every((n) => n.isPureGroup)) {
          // Quoted token where a subcommand is expected (should not happen for valid pure groups).
          pathLocked = true;
        } else {
          // Hybrid group like `eris ask "<question>" --issue ...`: lock onto `ask`.
          pathLocked = true;
        }
        continue;
      }

      // Check `<issue|suggest|fatal>` word-alternation subcommand synopsis.
      const altArms = parseWordAlternation(tok.value);
      if (altArms && activeNodes.length === 1 && activeNodes[0]!.isPureGroup) {
        const parent = activeNodes[0]!;
        const nextNodes: Array<CommandNode> = [];
        let allValid = true;
        for (const arm of altArms) {
          if (!parent.subcommands.has(arm)) {
            allValid = false;
            const parentLabel = parent.path.length === 0 ? "eris" : `eris ${parent.path}`;
            findings.push({
              file: inv.file,
              line: inv.line,
              rule: parent.path.length === 0 ? "unknown-command" : "unknown-subcommand",
              command: parentLabel,
              token: arm,
              detail: `unknown ${parent.path.length === 0 ? "command" : "subcommand"} '${arm}' in '${tok.value}' under '${parentLabel}' (from: ${inv.raw})`,
            });
          } else {
            const childPath = parent.path.length === 0 ? arm : `${parent.path} ${arm}`;
            const child = registry.commands.get(childPath);
            if (child) nextNodes.push(child);
          }
        }
        if (!allValid) {
          failedCommandResolution = true;
          break;
        }
        activeNodes = nextNodes;
        if (activeNodes.every((n) => n.subcommands.size === 0)) pathLocked = true;
        continue;
      }

      // Spaced subcommand alternations in synopsis tables (e.g. `eris tokens ls | create | revoke`).
      if (
        activeNodes.length === 1 &&
        activeNodes[0]!.isPureGroup &&
        /^[a-z][a-z0-9-]*$/.test(tok.value) &&
        tokens[i + 1] &&
        !tokens[i + 1]!.quoted &&
        tokens[i + 1]!.value === "|"
      ) {
        const parent = activeNodes[0]!;
        const arms: Array<string> = [tok.value];
        let j = i;
        while (
          tokens[j + 1] &&
          !tokens[j + 1]!.quoted &&
          tokens[j + 1]!.value === "|" &&
          tokens[j + 2] &&
          !tokens[j + 2]!.quoted &&
          /^[a-z][a-z0-9-]*$/.test(tokens[j + 2]!.value)
        ) {
          arms.push(tokens[j + 2]!.value);
          j += 2;
        }
        if (arms.length >= 2) {
          const nextNodes: Array<CommandNode> = [];
          let allValid = true;
          for (const arm of arms) {
            if (!parent.subcommands.has(arm)) {
              allValid = false;
              const parentLabel = parent.path.length === 0 ? "eris" : `eris ${parent.path}`;
              findings.push({
                file: inv.file,
                line: inv.line,
                rule: parent.path.length === 0 ? "unknown-command" : "unknown-subcommand",
                command: parentLabel,
                token: arm,
                detail: `unknown ${parent.path.length === 0 ? "command" : "subcommand"} '${arm}' in '${arms.join(" | ")}' under '${parentLabel}' (from: ${inv.raw})`,
              });
            } else {
              const childPath = parent.path.length === 0 ? arm : `${parent.path} ${arm}`;
              const child = registry.commands.get(childPath);
              if (child) nextNodes.push(child);
            }
          }
          i = j;
          if (!allValid) {
            failedCommandResolution = true;
            break;
          }
          activeNodes = nextNodes;
          if (activeNodes.every((n) => n.subcommands.size === 0)) pathLocked = true;
          continue;
        }
      }

      // Meta-placeholders like `eris <group> <verb> --help`, `npx @sibylline-labs/eris@latest <command>`,
      // or wildcard group globs like `eris gate *` / `eris socrates *` (never at root `eris *`).
      if (isPlaceholderToken(tok.value) || (tok.value === "*" && activeNodes.every((n) => n.path.length > 0 && n.isPureGroup))) {
        genericPlaceholder = true;
        pathLocked = true;
        continue;
      }

      // Concrete subcommand descent.
      if (activeNodes.length === 1) {
        const current = activeNodes[0]!;
        if (current.subcommands.has(tok.value)) {
          const nextPath = current.path.length === 0 ? tok.value : `${current.path} ${tok.value}`;
          const nextNode = registry.commands.get(nextPath);
          if (nextNode) {
            activeNodes = [nextNode];
            if (nextNode.subcommands.size === 0) pathLocked = true;
            continue;
          }
        }

        if (current.isPureGroup) {
          const parentLabel = formatCommandLabel(activeNodes);
          findings.push({
            file: inv.file,
            line: inv.line,
            rule: current.path.length === 0 ? "unknown-command" : "unknown-subcommand",
            command: parentLabel,
            token: tok.value,
            detail: `unknown ${current.path.length === 0 ? "command" : "subcommand"} '${tok.value}' under '${parentLabel}' (from: ${inv.raw})`,
          });
          failedCommandResolution = true;
          break;
        }

        // Hybrid group (e.g. `ask`) receiving a positional argument that isn't a subcommand.
        pathLocked = true;
      }
    }

    if (failedCommandResolution) continue;
  }

  return findings;
}

function collectDocFiles(rootDir: string, entryPath: string, acc: Array<string>): void {
  const full = join(rootDir, entryPath);
  let st;
  try {
    st = statSync(full);
  } catch {
    return;
  }
  if (st.isFile()) {
    const dot = full.lastIndexOf(".");
    const ext = dot === -1 ? "" : full.slice(dot);
    if (DOC_EXTENSIONS.has(ext)) acc.push(full);
    return;
  }
  if (st.isDirectory()) {
    for (const child of readdirSync(full)) {
      if (child.startsWith(".")) continue;
      collectDocFiles(rootDir, join(entryPath, child), acc);
    }
  }
}

export function runPublicCliCheck(options: CheckOptions = {}): {
  readonly filesScanned: number;
  readonly invocationsChecked: number;
  readonly findings: ReadonlyArray<CliContractFinding>;
  readonly registrySource: string;
} {
  const rootDir = resolve(options.rootDir ?? process.cwd());
  const registry = options.registry ?? loadPublicRegistry({
    rootDir,
    erisDir: options.erisDir,
    registryFile: options.registryFile,
  });

  const files: Array<string> = [];
  for (const target of options.scanRoots ?? DEFAULT_SCAN_ROOTS) {
    collectDocFiles(rootDir, target, files);
  }
  files.sort();

  const allInvocations: Array<ExtractedInvocation> = [];
  for (const fullPath of files) {
    const rel = relative(rootDir, fullPath);
    const content = readFileSync(fullPath, "utf8");
    for (const inv of extractErisInvocations(rel, content)) {
      allInvocations.push(inv);
    }
  }

  const findings = validateInvocations(allInvocations, registry);
  return {
    filesScanned: files.length,
    invocationsChecked: allInvocations.length,
    findings,
    registrySource: registry.source,
  };
}

if (import.meta.main) {
  let erisDir: string | undefined;
  let registryFile: string | undefined;
  let rootDir: string | undefined;
  let scanRoots: Array<string> | undefined;

  try {
    const parsed = parseArgs({
      args: process.argv.slice(2),
      options: {
        "eris-dir": { type: "string" },
        registry: { type: "string" },
        root: { type: "string" },
        scan: { type: "string", multiple: true },
      },
      strict: true,
    });
    erisDir = parsed.values["eris-dir"];
    registryFile = parsed.values.registry;
    rootDir = parsed.values.root;
    if (parsed.values.scan && parsed.values.scan.length > 0) {
      scanRoots = parsed.values.scan;
    }
  } catch (err) {
    console.error(`check-public-cli-commands: invalid arguments: ${String(err)}`);
    process.exit(2);
  }

  let result;
  try {
    result = runPublicCliCheck({ rootDir, erisDir, registryFile, scanRoots });
  } catch (err) {
    console.error(`check-public-cli-commands: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }

  if (result.findings.length > 0) {
    console.error(
      `check-public-cli-commands failed with ${result.findings.length} finding(s) ` +
        `(scanned ${result.filesScanned} files, ${result.invocationsChecked} invocations):`,
    );
    for (const f of result.findings) {
      console.error(`  - [${f.rule}] ${f.file}:${f.line} — ${f.detail}`);
    }
    process.exit(1);
  }

  console.log(
    `check-public-cli-commands: ok (${result.invocationsChecked} eris invocations across ${result.filesScanned} files verified against public eris registry)`,
  );
}
