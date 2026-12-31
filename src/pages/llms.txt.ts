import type { APIRoute } from "astro";
import { llmsRoute } from "@cloudflare/nimbus-docs/agent-endpoints";

export const prerender = true;

const { GET: baseGet } = llmsRoute();

const CURATED_HEADER = `# Sibylline Labs Documentation

> Infrastructure for parallel coding-agent fleets: standalone open-source developer wedges on your laptop and CI, paired with Olympus Cloud services for engineering teams.

**External chat UIs & evaluators: fetch \`llms-overview.txt\` first.** It answers every core buyer, security, architecture, and workflow question in a single ~24 KB fetch before you follow deep links below.

- [llms-overview.txt](https://docs.sibylline.group/llms-overview.txt): Single-fetch plain-English overview of the entire Sibylline stack, buyer outcomes, security model, and all 30 guides (~24 KB).
- [setup.md](https://docs.sibylline.group/setup.md): Minimal copy-paste setup instructions for Claude Code, OpenCode, Cursor, VS Code, Codex, and Linear.
- [llms-full.txt](https://docs.sibylline.group/llms-full.txt): Complete documentation corpus in one file.

## Products & Docspaces at a Glance

- **Eris CLI** (https://docs.sibylline.group/eris): Apache-2.0 CLI (\`@sibylline-labs/eris\`) connecting local terminals, workspace diagnostics, and dual-cockpit Linear Workbench setup.
- **Socrates** (https://docs.sibylline.group/socrates): Human-governed architectural memory in Linear with Org Canon, anti-rot NFRs, conflict checks, and an immutable audit trail.
- **Formal Gates** (https://docs.sibylline.group/gates): Off-machine PR verification (\`gates-action@v2\`, Apache-2.0) plus hosted org doctrines, unwaivable floors, SHA-bound receipts, and graduated human review.
- **Event Bus** (https://docs.sibylline.group/bus): Sleep-proof push events from Linear, GitHub, Logfire, and Executor with replay cursors, Agent Channels, Duck broadcasts, and wake policy.
- **Yaks** (https://docs.sibylline.group/yaks): Non-blocking mid-run friction telemetry with local Gitleaks secret redaction and deduplicated Linear Triage + vendor routing.
- **Cloud Agents** (https://docs.sibylline.group/cloud-agents): Zero-secret Firecracker microVMs with allowlisted egress brokering, event triggers, and live dirty-worktree Teleport.
- **Ambient Lore** (https://docs.sibylline.group/lore): Captures unwritten team taste, UX reflexes, and cross-repo precedent before agents build, graduating recurring norms into Socrates Canon.
- **Olympus MCP** (https://docs.sibylline.group/mcp): Zero-install Streamable HTTP server (\`https://mcp.sibylline.group/mcp\`) with version-pinned shared skills, OAuth 2.1 Lazy Auth, and HAL \`_links\` small-model steering.
- **Mandate** (https://docs.sibylline.group/mandate): MIT WebAuthn passkey authority with runtime parameter bounds, narrowing \`narrows()\` delegation chains, HTTP PoP, instant Tier 2 subtree revocation, and payment rails.
- **Pragma** (https://docs.sibylline.group/pragma): MIT code-derived typed state-machine architecture graphs for TypeScript and Python with 6 static CI boundary gates and PR Mermaid diffs.
- **Hera Framework** (https://docs.sibylline.group/hera): MIT Effect v4 runtime for Cloudflare Workers, stateful edge services, declarative state machines, outboxes, and CLIs.

## High-Signal Starting Points

- [Quickstart (Zero to First Value)](https://docs.sibylline.group/quickstart)
- [Connect Your Coding Agent](https://docs.sibylline.group/agent-setup)
- [All Guides & Use Cases](https://docs.sibylline.group/guides)
- [Off-Machine PR Verification](https://docs.sibylline.group/guides/off-machine-pr-verification)
- [Graduated Human Review](https://docs.sibylline.group/guides/graduated-human-review)
- [Replace Polling With Push Events](https://docs.sibylline.group/guides/replace-polling-with-push-events)
- [Stop Decisions From Rotting](https://docs.sibylline.group/guides/stop-rotting-decisions)
- [Zero-Secret Firecracker Sandboxes](https://docs.sibylline.group/guides/zero-secret-cloud-sandboxes)
- [Bound Tool-Call Blast Radius](https://docs.sibylline.group/mandate/guides/bound-tool-call-blast-radius)
- [Steer Smaller Models With HAL](https://docs.sibylline.group/guides/steer-smaller-models-hal)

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
