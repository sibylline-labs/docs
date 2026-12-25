---
name: teleport
description: Move a live OpenCode V2 session and its uncommitted work between a laptop and a remote server with @sibylline-labs/opencode-teleport. Use when handing a session off or pulling it back.
metadata:
  kind: guide
---

# OpenCode Teleport

Needs Bun `>= 1.2.0` and `git`.

```sh
bun add -g @sibylline-labs/opencode-teleport@latest
teleport --version
teleport status
```

Push a session to a remote `opencode serve`, then pull it back:

```sh
teleport push --session "$SESSION_ID" --server "$LOCAL_SERVER" --remote "$REMOTE_SERVER" --remote-dir "$REMOTE_DIR" --transport rpc
teleport pull --session "$SESSION_ID" --server "$LOCAL_SERVER"
```

While a session is handed off, do not edit it locally. Pull it back first. A secret-scanner refusal is final: remove the secret, never bypass it.

Docs: `https://docs.sibylline.group/teleport/quickstart/index.md`.
