---
name: eris-yaks
description: Set up Eris Yaks and file, triage, or retry redacted, deduplicated tooling friction observations in Linear using eris yak ready, discover, config set, issue|suggest|fatal (including --vendor), reports, clusters, show, and retry. Use when configuring Yaks, triaging yak clusters, or when your tooling fights back mid-task.
---

# Set up and file Eris Yaks (`eris yak`)

Eris Yaks gives coding agents and engineers a non-blocking side channel to report tooling friction — broken commands, false-positive hooks, stale documentation flags, or missing capabilities — as deduplicated issues in Linear. Every report is scrubbed locally across 13 credential classes before leaving the machine, and environment/network hiccups warn and exit `0` so filing never breaks your active task.

Full documentation: `https://docs.sibylline.group/yaks/index.md` and `https://docs.sibylline.group/yaks/cli-reference/index.md`.

## 1. Check readiness (`eris yak ready`)

Check whether this machine is signed in and has a configured Linear destination (`eris yak ready` always exits `0` within 3 seconds, with empty `stderr`):

```sh
eris yak ready
eris yak ready --json
```

- If `"ready": true`, this machine is ready to file yaks immediately.
- If not signed in (`"signed_in": false`), ensure `@sibylline-labs/eris` is installed (`bun add -g @sibylline-labs/eris@latest`), run `eris login`, and ask your user to approve the browser device code (never ask them to paste tokens in chat).
- If Linear is disconnected (`yak-linear-disconnected`), ask an org admin to run `eris org connect-linear` or connect Linear at `https://dash.sibylline.group/yak/settings`.

Install the local bundled skills so future sessions load them automatically:

```sh
eris skills install eris-yaks yak-filing
```

## 2. Discover Linear teams and configure the destination

Until an org admin sets a destination, accepted yaks are stored and **parked** (`yak-parked-unconfigured`). Discover the workspace's Linear teams, projects, workflow states, and labels:

```sh
eris yak discover teams
eris yak discover states --team <KEY>
```

Show the teams to your user and ask which team should receive `[Yak]` issues, then save the destination (or configure it at `https://dash.sibylline.group/yak/settings`; `/yak/config` redirects there) and verify:

```sh
eris yak config set --team <KEY>
eris yak status
```

Optional flags on `eris yak config set`:
- `--state <id|name|none>` (omit to use the team's default Triage state)
- `--project <id|name|none>`
- `--labels <id|name,...>` (repeatable or comma-separated; `none` clears labels)

Configure a `SessionStart` hook in `~/.claude/settings.json` (merging into any existing hooks) so every session gets readiness context automatically:

```json
{
  "hooks": {
    "SessionStart": [
      { "hooks": [{ "type": "command", "command": "eris yak ready", "timeout": 10 }] }
    ]
  }
}
```

## 3. File a yak when tooling fights back

Never file a yak for bugs in the application code you are building — file only for friction in the tools, scripts, hooks, skills, or docs you work through. Pick the matching verb and file in the same turn you notice:

- `eris yak issue` — A confirmed or suspected tooling defect (a command errors unexpectedly, a hook blocks a legal edit, a doc names a nonexistent flag).
- `eris yak suggest` — A tooling improvement when nothing is broken (a missing CLI flag, a workflow you hand-rolled across multiple turns, a rule that adds ceremony without value). Speak in the first person.
- `eris yak fatal` — The harness or environment itself is broken and your task already stopped.

```sh
eris yak issue \
  --summary "One-line summary (<= 200 chars)" \
  --body "What happened vs what was expected (<= 4000 chars)" \
  --repro "bun test path/to/repro.test.ts"
```

### Additional filing flags

- `--body-file <path|->` — Read body from a file or piped `stdin` (mutually exclusive with `--body`).
- `--evidence <text>` / `--evidence-file <path|->` — Attach stack traces or log excerpts (`<= 20000` chars).
- `--repro <command>` — Reproduction command (`<= 2000` chars; never executed locally; excluded from `idempotency_key`).
- `--repo <owner/name>` — Target repository hint (repeatable up to 20, `<= 200` chars each; auto-derived from `git remote` `origin` when omitted).
- `--vendor` — Route the report (`route: "vendor"`) to Sibylline's tracker instead of your workspace when reporting defects or suggestions in `eris` itself. Track progress via `eris yak reports` or `https://dash.sibylline.group/yak/support`.
- `--no-redact` — Skip the client-side 13-class redaction pass (loudly warned; server still redacts before storage).
- `--json` (`--output json`) — Emit one JSON record on `stdout` (`{ verb, delivered, id?, idempotency_key?, replay?, contract_version?, key_mismatch?, configured?, redactions, error? }`) with `stderr` completely empty; always branch on `delivered`, never on `id == null`.

## 4. Triage, inspect, and retry observations

Use the query and admin subcommands (each exits `1` on failure with a 15-second timeout) to inspect clusters, track `--vendor` fixes, and requeue failed deliveries:

```sh
# Rank hot clusters in your workspace by recent sightings
eris yak clusters [--days 7|30] [--limit <1..50>] [--min-sightings <n>]

# Inspect a cluster (issue history + observations) or one observation in full
eris yak show <cluster-or-observation-id>

# List your org's --vendor reports and their live Linear state
eris yak reports

# Requeue a failed observation (org admin only; non-failed answers requeued: false with exit 0)
eris yak retry <observation-id>
```

To hand a yak observation or cluster directly to a Plutus loop (such as `yak-expedite`), resolve its Linear issue key with `eris loop resolve <YAK-ID>`.

## Troubleshooting slugs

If `eris yak` prints a `WARN` or `ERROR` slug, look up the exact `slug:` anchor in `https://docs.sibylline.group/eris/errors/index.md` or `https://docs.sibylline.group/yaks/troubleshooting/index.md`.
