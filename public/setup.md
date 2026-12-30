# Set up your agent for Sibylline

Instructions for coding agents, and for the people setting them up. Public skills on Olympus MCP need no sign-in and no local install.

## 1. Connect the MCP server

The endpoint is `https://mcp.sibylline.group/mcp`.

Claude Code:

```sh
claude mcp add --transport http sibylline https://mcp.sibylline.group/mcp
```

OpenCode:

```sh
opencode mcp add sibylline --url https://mcp.sibylline.group/mcp --global
```

Cursor (`~/.cursor/mcp.json` or `.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "sibylline": {
      "url": "https://mcp.sibylline.group/mcp"
    }
  }
}
```

Linear, and Claude on the web or mobile, sign in when the server is added. Give them `https://mcp.sibylline.group/org/mcp` instead.

To check the connection, call the `public_catalog` tool. Protected tools start OAuth sign-in the first time they are called.

Other clients and details: [MCP Quickstart](https://docs.sibylline.group/mcp/quickstart/index.md).

## 2. Install the CLI (optional)

Install the `eris` CLI only if you need local terminal workflows. It requires [Bun](https://bun.sh) 1.4.4 or later.

```sh
bun --version
bun add -g @sibylline-labs/eris@latest
eris login
eris whoami
```

`eris login` opens a browser for a person to approve the sign-in.

Other install methods: [Installation & Setup](https://docs.sibylline.group/eris/installation/index.md).

## 3. Read the docs

- [llms.txt](https://docs.sibylline.group/llms.txt): index of the documentation
- [llms-full.txt](https://docs.sibylline.group/llms-full.txt): the documentation in one file

Every docs page is also available as Markdown by appending `/index.md` to its URL.
