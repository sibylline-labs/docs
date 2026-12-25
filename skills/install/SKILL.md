---
name: install
description: Connect a coding agent or Linear workspace to the Sibylline Olympus MCP server and, only when needed, install the eris CLI. Use when a user asks to set up or connect Sibylline in Claude Code, OpenCode, VS Code, Cursor, or Linear.
metadata:
  kind: guide
---

# Install Sibylline

## 1. Connect the Olympus MCP server

`https://mcp.sibylline.group/mcp` serves Sibylline's public skills with no sign-in and nothing to install. Calling a protected Olympus product tool or reading an org-compiled skill (`skill://org/...`) triggers OAuth 2.1 Lazy Auth automatically.

### Claude Code

In a terminal:

```sh
claude mcp add --transport http sibylline https://mcp.sibylline.group/mcp
```

On the web or mobile, ask the user to add this URL as a custom connector in their claude.ai settings:

```text
https://mcp.sibylline.group/org/mcp
```

claude.ai signs in when the connector is added. Don't use `/mcp` there: claude.ai saves it as "No sign-in", and a web or mobile session can't sign in from a tool call.

### OpenCode

Enable the `mcp_skills` flag for native SEP-2640 skills loading:

```sh
opencode mcp add sibylline --url https://mcp.sibylline.group/mcp --global
OPENCODE_FLAGS=mcp_skills opencode
```

### VS Code (Copilot)

Add to `~/.copilot/mcp-config.json` (or `.vscode/mcp.json`):

```json
{ "mcpServers": { "sibylline": { "type": "http", "url": "https://mcp.sibylline.group/mcp" } } }
```

### Cursor

Add to `~/.cursor/mcp.json` (or `.cursor/mcp.json`):

```json
{ "mcpServers": { "sibylline": { "url": "https://mcp.sibylline.group/mcp" } } }
```

### Linear (Custom MCP Connector)

Linear authorizes at connect time. Point the Custom MCP Connector at the auth-required alias:

```text
https://mcp.sibylline.group/org/mcp
```

This challenges immediately with all read scopes and opens Dash browser consent once during setup.

### Verify

Call `public_catalog` and read any skill with `sibylline_guide` (pass `links: "next"` in scripted loops).

## 2. Install the `eris` CLI (only for local CLI workflows)

`eris` needs Bun `>= 1.4.4`. Ask the user before installing anything:

```sh
bun add -g @sibylline-labs/eris@latest
eris login
eris whoami
```

Ask the user to approve the browser device code. Never ask them to paste a token.

To also register `eris-loop`, `eris-tpm`, and `eris-review` with Linear's local coding worker, run `eris workbench setup` from that global install (and check with `eris workbench doctor`) — see the `linear-workbench` skill or `https://docs.sibylline.group/eris/workbench/index.md`.

Full Olympus MCP docs: `https://docs.sibylline.group/mcp/index.md`
