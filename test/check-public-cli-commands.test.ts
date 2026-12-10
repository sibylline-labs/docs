import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildRegistry,
  extractErisInvocations,
  loadPublicRegistry,
  type PublicCliRegistry,
  runPublicCliCheck,
  validateInvocations,
} from "../scripts/check-public-cli-commands";

const FIXTURE_REGISTRY: PublicCliRegistry = buildRegistry(
  {
    schema: "eris-docs/1",
    version: "test",
    commands: [
      {
        schema: "eris-help/1",
        path: "",
        usage: "eris <command> [args]",
        commands: [
          { name: "login" },
          { name: "tokens" },
          { name: "org" },
          { name: "gate" },
          { name: "yak" },
          { name: "ask" },
          { name: "bus" },
          { name: "loop" },
          { name: "socrates" },
          { name: "skills" },
          { name: "doctrine" },
        ],
        flags: [
          { name: "--output" },
          { name: "--json" },
          { name: "--version" },
          { name: "--help", alias: "-h" },
        ],
      },
      { schema: "eris-help/1", path: "login", usage: "eris login", flags: [{ name: "--help", alias: "-h" }] },
      {
        schema: "eris-help/1",
        path: "tokens",
        usage: "eris tokens <command>",
        commands: [{ name: "ls" }, { name: "create" }, { name: "revoke" }],
        flags: [{ name: "--help", alias: "-h" }],
      },
      { schema: "eris-help/1", path: "tokens ls", usage: "eris tokens ls", flags: [{ name: "--help", alias: "-h" }] },
      {
        schema: "eris-help/1",
        path: "tokens create",
        usage: "eris tokens create --name <name> --scope <s:a>",
        flags: [{ name: "--name" }, { name: "--scope" }, { name: "--help", alias: "-h" }],
      },
      { schema: "eris-help/1", path: "tokens revoke", usage: "eris tokens revoke <id>", flags: [{ name: "--help", alias: "-h" }] },
      {
        schema: "eris-help/1",
        path: "org",
        usage: "eris org <command>",
        commands: [{ name: "delete" }, { name: "webhooks" }],
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "org delete",
        usage: "eris org delete --export | --confirm <workspace>",
        flags: [{ name: "--export" }, { name: "--confirm" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "org webhooks",
        usage: "eris org webhooks logfire",
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "gate",
        usage: "eris gate <command>",
        commands: [{ name: "record" }, { name: "check" }],
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "gate record",
        usage: "eris gate record <gate> --issue <KEY>",
        flags: [{ name: "--issue" }, { name: "--verdict" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "gate check",
        usage: "eris gate check --issue <KEY>",
        flags: [{ name: "--issue" }, { name: "--profile" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "yak",
        usage: "eris yak <command>",
        commands: [{ name: "issue" }, { name: "suggest" }, { name: "fatal" }],
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "yak issue",
        usage: "eris yak issue --summary <text> --body <text>",
        flags: [{ name: "--summary" }, { name: "--body" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "yak suggest",
        usage: "eris yak suggest --summary <text> --body <text>",
        flags: [{ name: "--summary" }, { name: "--body" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "yak fatal",
        usage: "eris yak fatal --summary <text> --body <text>",
        flags: [{ name: "--summary" }, { name: "--body" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "ask",
        usage: 'eris ask "<question>" --issue <KEY> [--option <id>]',
        commands: [{ name: "stats" }, { name: "wait" }],
        flags: [{ name: "--issue" }, { name: "--option" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "ask stats",
        usage: "eris ask stats [--since <dur>]",
        flags: [{ name: "--since" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "ask wait",
        usage: "eris ask wait <id>",
        flags: [{ name: "--timeout" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "bus",
        usage: "eris bus <command>",
        commands: [{ name: "send" }],
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "bus send",
        usage: "eris bus send --to <subject>",
        flags: [{ name: "--to" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "loop",
        usage: "eris loop <command>",
        commands: [{ name: "resume" }, { name: "reap" }, { name: "hand-back" }],
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "loop resume",
        usage: "eris loop resume <ref> | --all [--prompt <text>]",
        flags: [{ name: "--all" }, { name: "--prompt" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "loop reap",
        usage: "eris loop reap [--dry-run] [--repo <abs>]...",
        flags: [{ name: "--dry-run" }, { name: "--repo" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "loop hand-back",
        usage: "eris loop hand-back <ISSUE> --claim <id>",
        flags: [{ name: "--claim" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "socrates",
        usage: "eris socrates <command>",
        commands: [{ name: "settings" }],
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "socrates settings",
        usage: "eris socrates settings <command>",
        commands: [{ name: "enrolment" }, { name: "policy" }],
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "socrates settings enrolment",
        usage: "eris socrates settings enrolment [<project> [--remove]]",
        flags: [{ name: "--remove" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "socrates settings policy",
        usage: "eris socrates settings policy [... --preview]",
        flags: [{ name: "--preview" }, { name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "skills",
        usage: "eris skills <command>",
        commands: [{ name: "install" }],
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "skills install",
        usage: "eris skills install [skill...]",
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "doctrine",
        usage: "eris doctrine <command>",
        commands: [{ name: "effect" }],
        flags: [{ name: "--help", alias: "-h" }],
      },
      {
        schema: "eris-help/1",
        path: "doctrine effect",
        usage: 'eris doctrine effect [--profiles <file>] < {"contract":"surfaces"}',
        flags: [{ name: "--profiles" }, { name: "--help", alias: "-h" }],
      },
    ],
  },
  "fixture",
);

function checkDoc(markdown: string) {
  return validateInvocations(extractErisInvocations("fixture.mdx", markdown), FIXTURE_REGISTRY);
}

describe("check-public-cli-commands", () => {
  // admits: algorithmic: pure-group vs hybrid-group dispatch and longest-prefix command resolution cannot be enforced by TS types
  test("flags unknown top-level verb and unknown pure-group subcommand", () => {
    const md = [
      "```sh",
      "eris lint --all",
      "eris gate bogus --issue ABC-1",
      'eris ask "Proceed?" --issue ABC-1 --option yes',
      "```",
    ].join("\n");

    const findings = checkDoc(md);
    expect(findings.map((f) => [f.rule, f.token])).toEqual([
      ["unknown-command", "lint"],
      ["unknown-subcommand", "bogus"],
    ]);
  });

  // admits: algorithmic: flag-set membership over --flag=val, removed flags, short flags, and bundled short-flag clusters (-hz)
  test("flags unknown long flag, misspelled flag (--scopes), removed flag (--cancel), --flag=val, and unknown short flag clusters", () => {
    const md = [
      "```sh",
      "eris tokens create --name ci --scopes gates:read",
      "eris org delete --cancel",
      "eris tokens ls -z",
      "eris tokens ls -hz",
      "eris ask stats --window=7d",
      "```",
    ].join("\n");

    const findings = checkDoc(md);
    expect(findings.map((f) => [f.rule, f.token])).toEqual([
      ["unknown-flag", "--scopes"],
      ["unknown-flag", "--cancel"],
      ["unknown-flag", "-z"],
      ["unknown-flag", "-z"],
      ["unknown-flag", "--window"],
    ]);
  });

  // admits: algorithmic: shell tokenization across backslash continuations, env/runner/control-flow prefixes, subshells, and chains
  test("extracts and validates backslash continuations, env/runner/control-flow prefixes, subshells, and shell chains", () => {
    const md = [
      "```sh",
      "eris gate record plan-review \\",
      "  --issue ABC-1 --bogus-flag x",
      "bunx --bun @sibylline-labs/eris@latest lint --all",
      "ERIS_ORG=01HZX eris baseline diff",
      'TOK="$(eris tokens create --name x --scopes gates:read)"',
      "eris login && eris gate fake",
      "if ! eris linear projects --output json; then echo hold; fi",
      "```",
    ].join("\n");

    const findings = checkDoc(md);
    expect(findings.map((f) => [f.rule, f.token])).toEqual([
      ["unknown-flag", "--bogus-flag"],
      ["unknown-command", "lint"],
      ["unknown-command", "baseline"],
      ["unknown-flag", "--scopes"],
      ["unknown-subcommand", "fake"],
      ["unknown-command", "linear"],
    ]);
  });

  // admits: algorithmic: alternation expansion validates every branch (<a|b>, a|b, spaced a | b) and grouped optional flags
  test("expands synopsis alternations and grouped optional flags", () => {
    const bad = [
      "```sh",
      'eris yak <issue|bogus> --summary "x"',
      "eris org delete (--confirm <w> | --cancel)",
      "```",
      "",
      "| Col |",
      "| --- |",
      "| `eris yak issue\\|bogus` |",
      "| `eris tokens ls \\| bogus` |",
    ].join("\n");

    expect(checkDoc(bad).map((f) => [f.rule, f.token])).toEqual([
      ["unknown-subcommand", "bogus"],
      ["unknown-flag", "--cancel"],
      ["unknown-subcommand", "bogus"],
      ["unknown-subcommand", "bogus"],
    ]);

    const good = [
      "```sh",
      "eris yak <issue|suggest|fatal> --summary <text> -h",
      "eris org delete (--confirm <w> | --export)",
      "```",
      "",
      "| `eris yak issue\\|suggest\\|fatal` | `eris tokens ls \\| create \\| revoke` |",
    ].join("\n");
    expect(checkDoc(good)).toEqual([]);
  });

  // admits: algorithmic: quote-state machine, -- passthrough boundary, global flag skipping, and non-shell fence filtering prevent false positives
  test("ignores flag-like text inside quotes, after -- passthrough, and inside non-shell blocks; allows global flags before subcommands", () => {
    const md = [
      "```sh",
      'eris yak issue --summary "--not-a-flag" --body "text"',
      "eris bus send --to issue:ABC-1 -- --not-a-flag",
      "eris --output json org webhooks",
      "```",
      "",
      "```json",
      '{"summary": "eris bogus --fake"}',
      "```",
    ].join("\n");

    expect(checkDoc(md)).toEqual([]);
  });

  // admits: algorithmic: MDX fence nesting, indentation, JSX <CopyPrompt text="..."> extraction, bare-pipe synopsis vs shell pipeline disambiguation, nested brackets, redirections, and ignore markers
  test("validates inline backtick commands, CopyPrompt attributes, nested/indented/titled fences, bare-pipe synopses, repeatable/nested brackets, and shell redirections", () => {
    const bad = [
      "Mint with `eris tokens create --name ci --scopes gates:read`.",
      '<CopyPrompt text="Install via npx @sibylline-labs/eris@latest lint --all, then run eris gate fake." />',
      "",
      "````markdown title=\"AGENTS.md\"",
      "```sh",
      'eris yak issue --bogus-flag "x"',
      "```",
      "````",
      "",
      "<Steps>",
      '  <Step title="Install">',
      '    ```sh title="install.sh"',
      "    npx @sibylline-labs/eris@latest lint --all",
      "    ```",
      "  </Step>",
      "</Steps>",
      "",
      "~~~sh",
      "eris baseline diff",
      "~~~",
      "",
      "Bad bare pipe: `eris loop resume <ref> | --bogus`",
    ].join("\n");

    expect(checkDoc(bad).map((f) => [f.rule, f.token])).toEqual([
      ["unknown-flag", "--scopes"],
      ["unknown-command", "lint"],
      ["unknown-subcommand", "fake"],
      ["unknown-flag", "--bogus-flag"],
      ["unknown-command", "lint"],
      ["unknown-command", "baseline"],
      ["unknown-flag", "--bogus"],
    ]);

    const good = [
      "{/* cli-check-ignore: explicit negative mention */}",
      "There is no public `eris horsemen` verb yet.",
      '<CopyPrompt text="Install globally with npx @sibylline-labs/eris@latest skills install eris-socrates, and sign in with eris." />',
      "Valid bare pipe: `eris loop resume <ref> | --all [--prompt <text>]`",
      "Repeatable & nested: `eris loop reap [--dry-run] [--repo <abs>]... [--output json]`",
      "Nested brackets: `eris socrates settings enrolment [<project> [--remove]]`",
      "Ellipsis: `eris socrates settings policy [... --preview]`",
      "Meta-placeholder & wildcard: `eris <group> <verb> --help`, `npx @sibylline-labs/eris@latest <command>`, `eris gate *`",
      "```sh",
      "eris loop hand-back ABC-123 --claim <claim-id> < result.md",
      'eris doctrine effect [--profiles <file>] < {"contract": "surfaces"}',
      "```",
    ].join("\n");

    expect(checkDoc(good)).toEqual([]);
  });

  // admits: boundary-io: real subprocess/file boundary error handling per NFR-FAILCLOSED-1
  test("fails closed when registry path is missing or invalid JSON", () => {
    const tmpDir = mkdtempSync(join(process.cwd(), "data-cli-reg-"));
    try {
      const badJsonPath = join(tmpDir, "bad.json");
      writeFileSync(badJsonPath, "{not valid json");
      expect(() => loadPublicRegistry({ registryFile: badJsonPath })).toThrow(/Invalid JSON/);

      const wrongSchemaPath = join(tmpDir, "wrong-schema.json");
      writeFileSync(wrongSchemaPath, JSON.stringify({ schema: "other/1", commands: [] }));
      expect(() => loadPublicRegistry({ registryFile: wrongSchemaPath })).toThrow(/Invalid eris-docs\/1/);

      expect(() => loadPublicRegistry({ erisDir: join(tmpDir, "does-not-exist") })).toThrow(/does not contain src\/main\.ts/);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  // admits: integration: end-to-end contract verification loading real eris-docs/1 from sibylline-labs/eris against real repository docs
  test("passes green across all olympus-docs MDX docs and skills against sibylline-labs/eris", () => {
    const result = runPublicCliCheck();
    expect(result.filesScanned).toBeGreaterThan(0);
    expect(result.invocationsChecked).toBeGreaterThan(100);
    expect(result.findings).toEqual([]);
  });
});
