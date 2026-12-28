---
name: demeter
description: Launch, inspect, attach to, and automate zero-secret cloud coding agent sandboxes in Demeter Cloud with eris demeter (connect-github, templates, triggers, connectors update, run, runs, cancel, attach). Use when setting up cloud agent runs, pre-warming repo templates, wiring Yak or Logfire event triggers, or attaching OpenCode V2 to a running sandbox.
metadata:
  kind: guide
---

# Demeter Cloud

Demeter Cloud runs OpenCode V2 coding agents inside zero-secret Firecracker microVMs, backed by an allowlisted egress proxy (`demeter-egress`), a dedicated write-capable GitHub App (`sibylline-demeter`), and short-lived attach tokens.

Needs `@sibylline-labs/eris` signed in via `eris login`, with the `portal_feature_demeter` flag and `demeter` entitlement active on your Olympus organization.

## 1. Connect GitHub & Allowlist Repos (Org Admin)

```sh
eris demeter connect-github status
eris demeter connect-github start
# Open authorize_url, then exchange with the state printed by start as --cookie-state:
eris demeter connect-github exchange \
  --code "<callback_code>" \
  --state "<callback_state>" \
  --cookie-state "<state_from_start>" \
  [--installation-id <n>]
eris demeter connect-github repos acme/app acme/api
```

## 2. Pre-Warm or Refresh Repo Templates (Org Admin)

```sh
eris demeter templates list
eris demeter templates warm acme/app
eris demeter templates refresh acme/app
```

Templates build a sealed, deny-all `$0/hr` paused checkpoint so runs copy-on-write fork in seconds.

## 3. Dispatch, Inspect, Attach & Cancel Runs

```sh
# Start an on-demand run (--prompt or --issue required; --budget-usd max 100, default 5)
eris demeter run \
  --repo acme/app \
  --issue ABC-123 \
  --prompt "Fix the bug, run tests, and open a draft PR." \
  --budget-usd 5 \
  --idempotency-key abc-123-attempt-1

# List runs newest first (pagination cursor prints to stderr, or next_cursor with --output json)
eris demeter runs --status running --limit 20
eris demeter runs --cursor <cursor>

# Attach local OpenCode V2 TUI (requires opencode on PATH; mints a 15-minute password)
eris demeter attach <runId>

# Cancel a live run (run owner or org admin; stays open if entitlement lapsed)
eris demeter cancel <runId>
```

## 4. Automate with Event Triggers (Org Admin)

```sh
# Yak backlog pickup (--team resolves Linear label names to UUIDs)
eris demeter triggers create --repo acme/app --preset yak-backlog-pickup --team ABC

# Logfire alert triage (requires --project-slug or --subject)
eris demeter triggers create --repo acme/app --preset logfire-alert-triage --project-slug acme-prod

eris demeter triggers list
eris demeter triggers enable <triggerId>
eris demeter triggers disable <triggerId>
eris demeter triggers delete <triggerId> --yes
```

## 5. Edit a Connector (Org Admin)

```sh
# Change only the named fields; the change prints on stderr first, and --dry-run sends nothing
eris demeter connectors update logs-api --repo acme/app --repo acme/web --dry-run
eris demeter connectors update logs-api --repo acme/app --repo acme/web
```

A static connector's sealed secret is kept on an edit that stays static and deleted by one that moves to `gcp-wif` or `oidc-bearer` (needs `--yes`); moving to a static sign-in reads the secret from stdin or the hidden prompt. If someone saved the connector in between, the command exits `3` with `demeter-version-conflict`: run it again.

## Rules

- Pass `--idempotency-key` on `eris demeter run` whenever a script or agent might retry; `eris` makes one attempt and never retries automatically.
- Never print, log, or pass credentials into a run prompt: `demeter-egress` injects upstream auth outside the VM and scrubs outbound bodies.
- `eris demeter attach` takes no `--output` flag and no local directory argument; it passes `OPENCODE_PASSWORD` strictly via the child process environment.
- Cloud runs can push only under `refs/heads/demeter/<run_id>/*` (or fast-forward a teleported feature branch) and open draft PRs only; they cannot push to default/protected branches or merge PRs.
- Every verb except `attach` accepts `--output json`. Destructive operations (`connect-github unbind`, `triggers delete`, clearing `connect-github repos`) require `--yes`.

## Docs

- Overview: `https://docs.sibylline.group/demeter/index.md`
- Quickstart: `https://docs.sibylline.group/demeter/quickstart/index.md`
- Runs & Attach: `https://docs.sibylline.group/demeter/runs-and-attach/index.md`
- Triggers & Templates: `https://docs.sibylline.group/demeter/triggers-and-templates/index.md`
- Security & Egress: `https://docs.sibylline.group/demeter/security-and-egress/index.md`
- CLI Reference: `https://docs.sibylline.group/demeter/cli-reference/index.md`
