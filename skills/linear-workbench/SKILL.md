---
name: linear-workbench
description: Install @sibylline-labs/eris globally, configure OpenCode or Claude Code ACP runtimes, register eris-loop, eris-tpm, and eris-review with Linear's local coding worker (eris workbench setup), and verify the setup with eris workbench doctor. Use when setting up or troubleshooting Linear Workbench with Eris.
metadata:
  kind: guide
---

# Linear Workbench Setup (`eris workbench`)

Register the three Eris ACP agents (`eris-loop`, `eris-tpm`, `eris-review`) with Linear's local coding worker so Linear Workbench can run doctrine-governed loops, multi-repo TPM sessions, and pull request reviews on this machine.

## 1. Prerequisites & global `eris` install

1. Confirm the Linear coding worker is installed from **Linear Desktop → Settings → Workbench → This device**.
2. Install `@sibylline-labs/eris` globally (requires Bun `>= 1.4.4`) or use a compiled `eris` binary on a stable path. Ask the user before installing packages globally:

```sh
bun --version
bun add -g @sibylline-labs/eris@latest
eris --version
```

**Never run `eris workbench setup` through `bunx` or `npx`.** Setup writes the resolved executable and entry path of the `eris` process you invoked into the worker's `/targets/eris-<role>` settings. An ephemeral `bunx`/`npx` cache path can break later when the cache is cleaned or rotated.

## 2. Choose and verify a coding agent runtime

`eris acp` auto-detects the first installed runtime in order — **OpenCode** first, then **Claude Code** (`claude-agent-acp`) — unless pinned in doctrine `routing:` or `--runtime`. Check which runtime is installed and signed in:

- **OpenCode:** Install from `https://opencode.ai/docs` and sign in with `opencode auth login`.
- **Claude Code:** Install Claude Code (`claude`, signed in) plus its ACP adapter globally:

```sh
npm install -g @agentclientprotocol/claude-agent-acp
```

If neither `opencode` nor `claude-agent-acp` is found, `eris workbench setup` refuses with `acp-runtime-missing`.

## 3. Register agents with Linear Workbench

Run `eris workbench setup` from the globally installed `eris`:

```sh
# Standard setup (registers eris-tpm, eris-loop, and eris-review)
eris workbench setup

# Non-interactive environments (no TTY)
eris workbench setup --yes

# Multi-repo TPM folder (adds the parent directory to the worker's allowed folders)
eris workbench setup --workspace-root ~/code --yes

# Register a subset of agents
eris workbench setup --targets tpm,loop --yes
```

Notes for multi-repo `eris-tpm` sessions:
- `eris-tpm` automatically sees sibling repositories recorded in Linear Desktop's `vcs.knownCheckouts` (`~/.linear/local-coding-worker/config.json`) in addition to direct `.git` children of a `--workspace-root` folder.
- The first time a child `eris-loop` worktree opens on a repository containing hooks or MCP settings, Linear Workbench pauses once per device to ask the user to trust that repository.

## 4. Verify with `eris workbench doctor`

```sh
eris workbench status
eris workbench doctor
```

Both commands also accept `--output json`. `eris workbench doctor` checks that the worker is running, a runtime is installed, every registered agent matches this `eris` binary and completes its handshake, and the doctrine for the current directory reads cleanly. Follow any printed `fix:` line (and open Linear Desktop if the worker is stopped).

## 5. Offline vs. signed-in mode

- **Signed out (offline):** Works immediately with local `doctrine.md` (or built-in `spine`/`deep` defaults), live plans, spoken overrides, child loops, and one-way door Approve/Deny prompts. No gate receipts are recorded.
- **Signed in:** Run `eris login` (browser device code — never ask the user to paste a token) and `eris skills install` to unlock hosted org Doctrine (`eris doctrine pull`), Socrates project context, SHA-bound gate receipts, and `eris tpm audit` tracker checks.

Docs: `https://docs.sibylline.group/eris/workbench/index.md` · `https://docs.sibylline.group/eris/acp/index.md` · `https://docs.sibylline.group/eris/dual-cockpit/index.md`.
