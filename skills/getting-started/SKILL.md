---
name: getting-started
description: Install @sibylline-labs/eris, authenticate via eris login, inspect organization context with eris whoami, install bundled Agent Skills, and navigate Sibylline docs across all six platform primitives via llms.txt and Markdown endpoints.
---

# Getting started with Sibylline & Eris CLI

`@sibylline-labs/eris` is the open-source CLI and agent-skill distribution for Sibylline's software factory primitives (**Socrates**, **Eris Yaks**, **Horsemen**, **Plutus / Loops**, **Formal Gates**, and **Olympus Bus**). Every command separates `stdout` (machine-parseable payloads and `--json` records) from `stderr` (diagnostics, interactive browser prompts, and structured `ERROR` / `slug:` / `fix:` blocks).

## 1. Read machine-friendly documentation

Every page on `https://docs.sibylline.group` ships a clean Markdown mirror alongside `llms.txt` indexes so you never need to parse HTML:

- Site index: `https://docs.sibylline.group/llms.txt`
- Full documentation bundle: `https://docs.sibylline.group/llms-full.txt`
- Section indexes:
  - `https://docs.sibylline.group/platform/llms.txt`
  - `https://docs.sibylline.group/eris/llms.txt`
  - `https://docs.sibylline.group/socrates/llms.txt`
  - `https://docs.sibylline.group/yaks/llms.txt`
  - `https://docs.sibylline.group/horsemen/llms.txt`
  - `https://docs.sibylline.group/plutus/llms.txt`
  - `https://docs.sibylline.group/gates/llms.txt`
  - `https://docs.sibylline.group/bus/llms.txt`
  - `https://docs.sibylline.group/hera/llms.txt`
- Per-page Markdown: append `/index.md` to any route (for example `https://docs.sibylline.group/eris/commands/index.md` or `https://docs.sibylline.group/eris/errors/index.md`).

## 2. Check Bun and install `@sibylline-labs/eris`

`eris` requires **Bun `>= 1.4.4`** on `PATH`. Verify Bun first; if missing, ask your user to install it from `https://bun.sh`:

```sh
bun --version
```

Install `@sibylline-labs/eris` globally (or run ephemerally with `bunx @sibylline-labs/eris@latest <command>` / `npx @sibylline-labs/eris@latest <command>`):

```sh
bun add -g @sibylline-labs/eris@latest
eris --version
```

## 3. Install bundled Agent Skills

Install the CLI's version-matched Agent Skills (`eris-yaks`, `yak-filing`, `eris-socrates`, `socrates-consult`, `socrates-capture`, `socrates-resolve`) into `~/.agents/skills/` (and `~/.claude/skills/` when `~/.claude` exists):

```sh
eris skills install
```

Inspect every command and flag composed into your installed `eris` binary offline at any time:

```sh
eris docs --json
```

## 4. Authenticate via `eris login`

Never ask your user to paste an API token into chat. Run `eris login` to start an RFC-8628 browser device grant against `https://api.sibylline.group`:

```sh
eris login
```

`eris` prints a verification URL and short user code on `stderr` and waits up to 10 minutes. Ask your user to open the URL, confirm the code matches while signed into their target organization, and approve. `eris` writes the minted `sib_<org>_...` token directly to `~/.eris/yaks.json` (`0600`) and automatically pulls the organization's hosted doctrine tree to `~/.eris/doctrine/<orgId>/`.

For headless CI runners, an org admin mints a scoped service token once:

```sh
eris tokens create --name gates-ci --scope gates:read
```

Set `ERIS_YAKS_TOKEN` and `ERIS_YAKS_URL=https://api.sibylline.group` in the CI secret store (`ERIS_YAKS_TOKEN` is never sent to the default URL unless `ERIS_YAKS_URL` is explicitly set).

## 5. Verify active organization state (`eris whoami`)

Confirm which organization the current working directory acts as (`ERIS_ORG` -> nearest `eris.yaml` `repo.org` -> default org in `~/.eris/yaks.json`), along with role, tier, Linear connection status, and active product entitlements:

```sh
eris whoami
eris whoami --json
```

If a repository belongs to a secondary organization on a multi-org machine, pin its 26-character uppercase org ID in `eris.yaml` at the repository root:

```yaml
repo:
  org: 01HZX3K5Q8W2N4R6T8V0Y2B4D6
```

Common organization setup verbs (admin):

```sh
eris org connect-linear                       # connect Linear workspace
eris org connect-github --account <org>       # bind GitHub App for Bus ingest
eris org webhooks logfire                     # read Logfire alert webhook URL
eris org billing checkout                     # print Stripe Checkout URL
eris slack link <link-url> --confirm          # link Slack account for Operator Asks
```

## Handling errors

On any failure, `eris` prints a structured block on `stderr` (`ERROR ...`, `slug: <slug>`, `fix: ...`, `docs: ...`). Match on `slug:`, follow the `fix:` lines verbatim, or fetch `https://docs.sibylline.group/eris/errors/index.md` for full remediation details.
