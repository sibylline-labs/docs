---
name: install
description: Connect a coding agent to the Sibylline MCP server and, only when needed, install the eris CLI. Use when a user asks to set up or connect Sibylline in Claude Code, OpenCode, VS Code or Cursor.
metadata:
  kind: guide
---

# Install Sibylline

## 1. Connect the MCP server

`https://mcp.sibylline.group/mcp` serves the public skills without sign-in and without installing anything.

Claude Code:

```sh
claude mcp add --transport http sibylline https://mcp.sibylline.group/mcp
```

OpenCode (native Skills over MCP needs the `mcp_skills` flag):

```sh
opencode mcp add sibylline --url https://mcp.sibylline.group/mcp --global
OPENCODE_FLAGS=mcp_skills opencode
```

VS Code (Copilot), in `~/.copilot/mcp-config.json`:

```json
{ "mcpServers": { "sibylline": { "type": "http", "url": "https://mcp.sibylline.group/mcp" } } }
```

Cursor, in `~/.cursor/mcp.json`:

```json
{ "mcpServers": { "sibylline": { "url": "https://mcp.sibylline.group/mcp" } } }
```

Then call the `public_catalog` tool and read a skill with `sibylline_guide`.

## 2. Install the CLI (only for signed-in products)

`eris` needs Bun `>= 1.4.4`. Ask the user before installing anything.

```sh
bun add -g @sibylline-labs/eris@latest
eris login
eris whoami
```

Ask the user to approve the browser device code. Never ask them to paste a token.

Full steps: `https://docs.sibylline.group/platform/quickstart/index.md`.
