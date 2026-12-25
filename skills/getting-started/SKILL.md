---
name: getting-started
description: Connect a coding agent to Sibylline via zero-install Olympus MCP (mcp.sibylline.group/mcp) or install @sibylline-labs/eris, sign in with GitHub or Linear, verify organization state with eris whoami, run eris doctor, and navigate Sibylline docs across all product lines via llms.txt and Markdown endpoints.
metadata:
  kind: guide
---

# Getting started with Sibylline & Eris CLI

Sibylline Labs ships standalone open-source developer wedges (`@sibylline-labs/agent-bus`, `@sibylline-labs/opencode-teleport`, `@sibylline-labs/mandate` + `@sibylline-labs/mandate-payments`, `sibylline-labs/gates-action@v2`, `@sibylline-labs/pragma`, `@sibylline-labs/hera`, and Apache-2.0 `@sibylline-labs/eris`) alongside **Olympus Cloud** (**Olympus MCP**, **Olympus Bus**, **Formal Gates & Plutus**, **Socrates**, **Eris Yaks**, **Demeter Cloud**, **Hosted Mandate**, **Multi-Tenant Graph**, and **Dionysus / Lore**).

Every `eris` command separates `stdout` (machine-parseable payloads and `--json` records) from `stderr` (diagnostics, interactive browser prompts, and structured `ERROR` / `slug:` / `fix:` blocks).

## 1. Read machine-friendly documentation

Every page on `https://docs.sibylline.group` ships a clean Markdown mirror alongside `llms.txt` indexes so you never need to parse HTML:

- Site index: `https://docs.sibylline.group/llms.txt`
- Full documentation bundle: `https://docs.sibylline.group/llms-full.txt`
- Section indexes (`<section>/llms.txt`):
  - `platform`, `mcp`, `eris`, `bus`, `teleport`, `demeter`, `mandate`, `gates`, `pragma`, `socrates`, `yaks`, `plutus`, `horsemen`, `lore`, `hera`, `api`, `mandate-api`
- Single-page RFC index: `https://docs.sibylline.group/rfcs/index.md`
- Per-page Markdown: append `/index.md` to any route (for example `https://docs.sibylline.group/eris/commands/index.md` or `https://docs.sibylline.group/eris/errors/index.md`).

## 2. Start zero-install over Olympus MCP (recommended)

Point any MCP-capable client at `https://mcp.sibylline.group/mcp` — all 15 public skills load anonymously with nothing to install, and authenticated product tools trigger OAuth 2.1 Lazy Auth automatically (use `https://mcp.sibylline.group/org/mcp` for Linear Custom MCP Connectors and for Claude Code on the web or mobile):

- Claude Code in a terminal: `claude mcp add --transport http sibylline https://mcp.sibylline.group/mcp`
- Claude Code on the web or mobile: ask the user to add `https://mcp.sibylline.group/org/mcp` as a custom connector in their claude.ai settings. It signs in when it is added.
- OpenCode: `opencode mcp add sibylline --url https://mcp.sibylline.group/mcp --global` (enable `OPENCODE_FLAGS=mcp_skills`)
- Full MCP guide: `https://docs.sibylline.group/mcp/quickstart/index.md`

## 3. Install `@sibylline-labs/eris` (for local CLI, Bus, Workbench, or Doctor workflows)

`eris` requires **Bun `>= 1.4.4`** on `PATH`. Verify Bun first; if missing, ask your user to install it from `https://bun.sh`:

```sh
bun --version
bun add -g @sibylline-labs/eris@latest
eris --version
```

Install the 8 CLI-bundled Agent Skills (`eris-bus`, `eris-doctor`, `eris-socrates`, `eris-yaks`, `socrates-capture`, `socrates-consult`, `socrates-resolve`, `yak-filing`) into `~/.agents/skills/` (and `~/.claude/skills/` when `~/.claude` exists), or inspect every composed command offline:

```sh
eris skills install
eris docs --json
```

## 4. Authenticate with GitHub or Linear (`eris login`)

Sign in at `https://dash.sibylline.group` with **GitHub** (creates a personal org immediately with zero Linear dependency for GA **Olympus Bus**, **Mandate**, and **Dionysus**) or **Linear** (1:1 workspace org). Every priced GA product starts on the **Always-On Free Tier** (`<= 3` active seats free forever, no credit card required; seats `#1`–`#3` stay free on paid à la carte too, and Seat `#4` starts a 14-day Team Upgrade Trial — see `https://docs.sibylline.group/platform/pricing/index.md`). Never ask your user to paste an API token into chat. Run `eris login` to start an RFC-8628 browser device grant:

```sh
eris login
```

`eris` prints a verification URL and short user code on `stderr`, writes the minted `sib_<org>_...` token atomically to `~/.eris/yaks.json` (`0600`), and automatically pulls your organization's hosted doctrine tree into `~/.eris/doctrine/<orgId>/`.

For headless CI runners, an org admin mints a scoped service token once:

```sh
eris tokens create --name gates-ci --scope gates:read
```

Always pair `ERIS_YAKS_TOKEN` with `ERIS_YAKS_URL=https://api.sibylline.group` in CI secrets (`ERIS_YAKS_TOKEN` is never sent to an implicit host).

## 5. Verify active organization state (`eris whoami` & `eris doctor`)

Confirm which organization the current directory acts as (`ERIS_ORG` -> nearest `eris.yaml` `repo.org` -> default org in `~/.eris/yaks.json`), along with role, tier, Linear status, and product entitlements:

```sh
eris whoami
eris whoami --json
eris doctor
```

If a repository belongs to a secondary organization on a multi-org machine, pin its 26-character uppercase org ID in `eris.yaml` at the repository root:

```yaml
repo:
  org: 01HZX3K5Q8W2N4R6T8V0Y2B4D6
```

Common organization & local setup verbs:

```sh
eris org connect-linear                       # connect Linear workspace (admin)
eris org connect-github --account <org>       # bind GitHub App for GA Bus ingest (admin)
eris org webhooks logfire                     # read Logfire alert webhook URL (admin)
eris org webhooks executor                    # read Executor MCP Events webhook credentials (admin)
eris org billing checkout                     # print Stripe Checkout URL (admin)
eris slack link <link-url> --confirm          # link Slack account for Asks & Lore
eris workbench setup                          # register eris-loop/tpm/review with Linear Workbench
```

## Handling errors

On any failure, `eris` prints a structured block on `stderr` (`ERROR ...`, `slug: <slug>`, `fix: ...`, `docs: ...`). Match on `slug:`, follow the `fix:` lines verbatim, or fetch `https://docs.sibylline.group/eris/errors/index.md` for full remediation details.
