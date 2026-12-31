import type { APIRoute } from "astro";
import { llmsRoute } from "@cloudflare/nimbus-docs/agent-endpoints";

export const prerender = true;

const { GET: baseGet } = llmsRoute();

const CURATED_HEADER = `# Sibylline Labs Documentation

> Infrastructure for parallel coding-agent fleets: open-source developer wedges on your laptop and CI, paired with US-pinned Olympus Cloud services for teams.

Start with the compact overview or agent bootstrap instructions before pulling individual pages:

- [llms-overview.txt](https://docs.sibylline.group/llms-overview.txt): Compact plain-English overview of the entire Sibylline stack, use cases, and product map (~12 KB, ideal for one-fetch chat context).
- [setup.md](https://docs.sibylline.group/setup.md): Minimal copy-paste setup instructions for Claude Code, OpenCode, Cursor, VS Code, Codex, and Linear.
- [llms-full.txt](https://docs.sibylline.group/llms-full.txt): Full documentation corpus in a single file.

## Products at a Glance

- **Eris CLI** (https://docs.sibylline.group/eris): Open-source CLI (\`@sibylline-labs/eris\`, Apache-2.0) connecting local terminals, Linear Workbench, workspace diagnostics, and Olympus Cloud.
- **Socrates** (https://docs.sibylline.group/socrates): Living architectural memory in Linear with Canon, House NFR defaults, local scoring, and human-governed review Epics.
- **Formal Gates** (https://docs.sibylline.group/gates): Off-machine PR verification (\`gates-action@v2\`, Apache-2.0) plus hosted doctrines, SHA-bound receipts, and graduated human review.
- **Event Bus** (https://docs.sibylline.group/bus): Push-driven event delivery from Linear, GitHub, Logfire, and Executor MCP Events, plus Agent Channels and Duck broadcasts.
- **Yaks** (https://docs.sibylline.group/yaks): Non-blocking harness friction telemetry with local Gitleaks redaction and deduplicated Linear Triage clustering.
- **Cloud Agents** (https://docs.sibylline.group/cloud-agents) *(Preview)*: Zero-secret Firecracker sandboxes and live dirty-worktree Teleport between laptop, BYO server, and Olympus Cloud.
- **Ambient Lore** (https://docs.sibylline.group/lore) *(Preview)*: Captures unwritten team reflexes and precedent before agents build, pairing with Socrates and ambient Slack.
- **Olympus MCP** (https://docs.sibylline.group/mcp): Zero-install Streamable HTTP server (\`https://mcp.sibylline.group/mcp\`) with public skills, OAuth 2.1 Lazy Auth, and HAL \`_links\` steering.
- **Mandate** (https://docs.sibylline.group/mandate): Zero-dependency MIT WebAuthn passkey authority, HTTP PoP, narrowing delegation lattice, and payment rails.
- **Pragma** (https://docs.sibylline.group/pragma): MIT code-derived typed state-machine architecture graphs for TypeScript and Python with 6 static boundary gates.
- **Hera Framework** (https://docs.sibylline.group/hera): MIT Effect v4 runtime for Cloudflare Workers, US-pinned SQLite Durable Objects, outboxes, and CLIs.

## Top Guides

- [All Guides & Use Cases](https://docs.sibylline.group/guides)
- [Quickstart (Zero to First Value)](https://docs.sibylline.group/quickstart)
- [Connect Your Coding Agent](https://docs.sibylline.group/agent-setup)
- [Replace Polling With Push Events](https://docs.sibylline.group/guides/replace-polling-with-push-events)
- [Zero-Secret Firecracker Sandboxes](https://docs.sibylline.group/guides/zero-secret-cloud-sandboxes)
- [Bound Tool-Call Blast Radius](https://docs.sibylline.group/mandate/guides/bound-tool-call-blast-radius)
- [Stop Decisions From Rotting](https://docs.sibylline.group/guides/stop-rotting-decisions)
- [Off-Machine PR Verification](https://docs.sibylline.group/guides/off-machine-pr-verification)
- [Enforce 6 Static Boundary Gates in CI](https://docs.sibylline.group/pragma/guides/six-static-boundary-gates)

---

`;

export const GET: APIRoute = async (context) => {
  const response = await baseGet(context);
  if (!response.ok) return response;
  const defaultBody = await response.text();
  return new Response(`${CURATED_HEADER}${defaultBody}`, {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("Content-Type") ?? "text/plain; charset=utf-8",
    },
  });
};
