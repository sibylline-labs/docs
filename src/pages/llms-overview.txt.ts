import type { APIRoute } from "astro";

export const prerender = true;

const OVERVIEW = `# Sibylline Stack Overview

> Compact plain-English map of Sibylline Labs open-source wedges and Olympus Cloud infrastructure. Designed to fit cleanly in a single fetch for chat UIs and coding agents.

- Docs site: https://docs.sibylline.group
- Dashboard: https://dash.sibylline.group
- MCP endpoint (coding agents, Lazy Auth): https://mcp.sibylline.group/mcp
- MCP endpoint (Linear, Claude web/mobile, upfront OAuth): https://mcp.sibylline.group/org/mcp
- Agent setup bootstrap: https://docs.sibylline.group/setup.md
- Full page index: https://docs.sibylline.group/llms.txt
- Complete docs corpus: https://docs.sibylline.group/llms-full.txt

---

## What Sibylline Does

Teams running parallel coding agents (Claude Code, OpenCode, Cursor, VS Code, Codex) quickly hit the same operational bottlenecks: agents poll APIs in noisy loops, secrets leak into sandbox environments, tool-call permissions are too wide, architectural decisions rot in forgotten markdown files, PR verification happens only on the agent's own machine, and teams discover tooling friction weeks too late.

Sibylline solves these bottlenecks with **modular, standalone open-source wedges** that run locally or in CI with zero account, paired with **Olympus Cloud** services that share state across an engineering team on US-pinned Cloudflare Durable Objects. Everything anchors in the tools teams already use—GitHub, Linear, Slack, Executor, and Logfire—rather than introducing a shadow issue tracker.

---

## How to Get Started in 5 Minutes

### Path A: Connect over MCP (Zero install, zero sign-in)

Public skills need no account and no local package:

- Claude Code: \`claude mcp add --transport http sibylline https://mcp.sibylline.group/mcp\`
- OpenCode: \`opencode mcp add sibylline --url https://mcp.sibylline.group/mcp --global\`
- Cursor (\`~/.cursor/mcp.json\`): \`{ "mcpServers": { "sibylline": { "url": "https://mcp.sibylline.group/mcp" } } }\`
- VS Code (\`~/.copilot/mcp-config.json\`): \`{ "mcpServers": { "sibylline": { "type": "http", "url": "https://mcp.sibylline.group/mcp" } } }\`
- Linear & Claude web/mobile: use \`https://mcp.sibylline.group/org/mcp\` so OAuth completes upfront when adding the connector.

Call \`public_catalog\` to confirm the connection. Protected tools automatically trigger OAuth 2.1 sign-in on first call (Lazy Auth).

### Path B: Install the Eris CLI (Local terminal workflows)

Requires Bun 1.4.4 or later:

\`\`\`sh
bun add -g @sibylline-labs/eris@latest
eris login
eris whoami
\`\`\`

\`eris login\` uses an RFC 8628 browser device flow so agents never handle passwords or static API keys. You can sign in at https://dash.sibylline.group with **GitHub** (creates a personal org immediately; no Linear required) or **Linear** (provisions an isolated org mapped 1:1 to your workspace).

---

## High-Value Use Cases

1. **Inter-agent messaging without polling or wake storms (Event Bus)**
   Replace polling loops with push-driven event delivery from Linear, GitHub, Logfire, and Executor. Coordinate parallel agents with Agent Channels and Duck broadcasts, backed by replay cursors, wake standing, and sandbox leases.
   Guide: https://docs.sibylline.group/guides/replace-polling-with-push-events

2. **Zero-secret cloud coding agents (Cloud Agents — Preview)**
   Run coding agents inside Firecracker microVMs where real API credentials never enter the sandbox. Egress is allowlist-brokered outside the VM, git pushes are restricted to draft PRs, and live dirty worktrees teleport between your laptop and the cloud.
   Guide: https://docs.sibylline.group/guides/zero-secret-cloud-sandboxes

3. **Bound tool-call blast radius with passkeys (Mandate)**
   Replace wide bearer tokens with short-lived, cryptographically signed delegation chains rooted in WebAuthn passkeys. Each child delegation can only narrow permissions via the \`narrows()\` lattice—never widen them—and hosted Mandate adds instant chain revocation and payment rails.
   Guide: https://docs.sibylline.group/mandate/guides/bound-tool-call-blast-radius

4. **Stop decisions and NFRs from rotting (Socrates)**
   Keep architectural decisions, Org Canon, and non-functional requirements inside Linear living docs projected from an immutable audit log. Agents consult Canon before planning and propose structured updates for human review instead of rewriting docs silently.
   Guide: https://docs.sibylline.group/guides/stop-rotting-decisions

5. **Graduate off mandatory human PR review (Formal Gates)**
   Run composable checks in GitHub Actions (\`gates-action@v2\`) with zero SaaS dependency, or graduate to hosted doctrines, unwaivable safety floors, SHA-bound verification receipts, and risk-tiered human review.
   Guide: https://docs.sibylline.group/guides/off-machine-pr-verification

6. **Code-derived architecture graphs & static boundaries (Pragma)**
   Annotate service doors, clients, envelopes, and trust anchors in TypeScript or Python. Pragma derives the live architecture graph directly from code, checks six static boundary gates in CI, and posts Mermaid diffs on pull requests.
   Guide: https://docs.sibylline.group/pragma/guides/six-static-boundary-gates

---

## Product Map

### Platform Products (docs.sibylline.group)

| Product | Status | Summary | Docs |
| --- | --- | --- | --- |
| **Eris CLI** | GA (Apache-2.0) | Terminal CLI composing product plugins, workspace diagnostics, and Linear Workbench setup. | https://docs.sibylline.group/eris |
| **Socrates** | GA | Living architectural memory in Linear with Canon, House NFR defaults, local rubric scoring, and review Epics. | https://docs.sibylline.group/socrates |
| **Formal Gates** | GA (OSS + Cloud) | Off-machine PR verification (\`gates-action@v2\`), org doctrines, unwaivable floors, and SHA-bound receipts. | https://docs.sibylline.group/gates |
| **Event Bus** | GA (OSS + Cloud) | Push-driven event delivery (Linear, GitHub, Logfire, Executor), replay cursors, Agent Channels, and Duck broadcasts. | https://docs.sibylline.group/bus |
| **Yaks** | GA | Non-blocking harness friction telemetry with local Gitleaks redaction and deduplicated Linear Triage clustering. | https://docs.sibylline.group/yaks |
| **Cloud Agents** | Preview | Zero-secret Firecracker microVMs, allowlisted egress brokering, event triggers, and live Teleport worktree mobility. | https://docs.sibylline.group/cloud-agents |
| **Ambient Lore** | Preview | Captures unwritten team reflexes and precedent before agents build, with Chatham House safety and Slack posture controls. | https://docs.sibylline.group/lore |
| **Olympus MCP** | GA | Zero-install Streamable HTTP server (\`mcp.sibylline.group/mcp\`), public skills catalog (SEP-2640), Lazy Auth OAuth 2.1, and HAL \`_links\`. | https://docs.sibylline.group/mcp |

### Standalone Open-Source Docspaces

| Docspace | License | Summary | Docs |
| --- | --- | --- | --- |
| **Mandate** | MIT | Zero-dep WebCrypto passkey authority, HTTP PoP, narrowing delegation lattice, Touch ID Playground, and payment rails. | https://docs.sibylline.group/mandate |
| **Pragma** | MIT | Typed state-machine architecture graphs for TypeScript and Python, six static boundary gates, Compromise Lab, and live Olympus Graph. | https://docs.sibylline.group/pragma |
| **Hera Framework** | MIT | Effect v4 runtime for Cloudflare Workers, US-pinned SQLite Durable Objects, declarative state machines, outboxes, and CLIs. | https://docs.sibylline.group/hera |

### API References

- **Socrates API Reference**: https://docs.sibylline.group/api
- **Mandate OpenAPI Reference**: https://docs.sibylline.group/mandate-api

---

## Architecture & Security Model

- **Bounded contexts**: Each Olympus product runs as an isolated Worker owning its own state, secrets, config keys, and verification. The edge gateway only authenticates, routes, and hands off—holding no vendor keys or domain logic.
- **Control plane vs. data plane**: Organization identity, members, sessions, and platform token custody live in the org plane (\`accounts\`). Product workers communicate via typed service bindings, RPC, or queues.
- **Zero-secret sandboxes**: Cloud Agents execute untrusted code inside isolated microVMs with no long-lived credentials on disk or in environment variables. Outbound calls pass through an allowlisted egress proxy that attaches credentials outside the VM.
- **Local redaction before egress**: Yaks runs local Gitleaks and pattern-based redaction on the developer's machine before telemetry leaves the host.
- **Off-agent verification**: Formal Gates verifies PR claims off the coding agent's machine and binds receipts to exact commit SHAs so an agent cannot self-certify its own work.
- **Multi-provider identity**: Sign in with GitHub or Linear. Bus, Mandate, and Ambient Lore work with GitHub sign-in alone; Socrates, Yaks, and hosted Formal Gates attach to Linear workspaces.

Security index:
- System topology: https://docs.sibylline.group/security/topology
- Control plane vs. data plane: https://docs.sibylline.group/security/planes
- Bounded contexts & trust boundaries: https://docs.sibylline.group/security/trust-boundaries
- Data protection: https://docs.sibylline.group/security/data-protection
- Zero-secret sandbox isolation: https://docs.sibylline.group/security/zero-secret-sandboxes
- Key & secret custody: https://docs.sibylline.group/security/secret-custody
- Local redaction & Gitleaks: https://docs.sibylline.group/security/redaction
- Off-agent verification model: https://docs.sibylline.group/security/off-agent-verification
- Cryptographic proofs & receipts: https://docs.sibylline.group/security/proofs-and-receipts
- Audit logs & forensic archive: https://docs.sibylline.group/security/audit-and-archive
- Vulnerability disclosure: https://docs.sibylline.group/security/disclosure

---

## Pricing Summary

On every priced Olympus Cloud product, the **first 3 active seats are free** on both the Always-On Free Tier and paid plans. You only pay for seats #4 and above, with automatic bundle discounts across multiple products. Open-source wedges (\`eris\`, \`agent-bus\`, \`opencode-teleport\`, \`mandate\`, \`gates-action@v2\`, \`pragma\`, \`hera\`) are free under MIT or Apache-2.0 with zero account required.

Full details: https://docs.sibylline.group/platform/pricing

---

## Complete Guide Directory (30 Guides)

- **Eris CLI**:
  - https://docs.sibylline.group/guides/eris-install-and-connect
  - https://docs.sibylline.group/guides/eris-dual-cockpit-workbench
  - https://docs.sibylline.group/guides/eris-workspace-health-and-ci *(Preview)*
- **Socrates**:
  - https://docs.sibylline.group/guides/stop-rotting-decisions
  - https://docs.sibylline.group/guides/anti-rot-nfrs-without-pm-hygiene
  - https://docs.sibylline.group/guides/human-governed-decision-audit
- **Formal Gates**:
  - https://docs.sibylline.group/guides/off-machine-pr-verification
  - https://docs.sibylline.group/guides/org-policy-and-team-scoping
  - https://docs.sibylline.group/guides/graduated-human-review *(Preview)*
- **Event Bus**:
  - https://docs.sibylline.group/guides/replace-polling-with-push-events
  - https://docs.sibylline.group/guides/fleet-coordination-channels-and-duck
  - https://docs.sibylline.group/guides/event-driven-agent-workflows
- **Yaks**:
  - https://docs.sibylline.group/guides/capture-friction-mid-run
  - https://docs.sibylline.group/guides/deduplicate-swarm-triage
  - https://docs.sibylline.group/guides/vendor-friction-routing
- **Cloud Agents** *(Preview)*:
  - https://docs.sibylline.group/guides/teleport-live-worktree
  - https://docs.sibylline.group/guides/zero-secret-cloud-sandboxes
  - https://docs.sibylline.group/guides/event-triggered-cloud-runs *(Preview)*
- **Ambient Lore** *(Preview)*:
  - https://docs.sibylline.group/guides/capture-unwritten-team-reflexes
  - https://docs.sibylline.group/guides/inject-precedent-pre-build
  - https://docs.sibylline.group/guides/ambient-slack-and-canon-graduation
- **Olympus MCP**:
  - https://docs.sibylline.group/guides/shared-zero-drift-skills
  - https://docs.sibylline.group/guides/instant-skill-rotation *(Preview)*
  - https://docs.sibylline.group/guides/steer-smaller-models-hal
- **Mandate**:
  - https://docs.sibylline.group/mandate/guides/bound-tool-call-blast-radius
  - https://docs.sibylline.group/mandate/guides/delegate-coordinator-authority
  - https://docs.sibylline.group/mandate/guides/chain-revocation-and-payments *(Preview)*
- **Pragma**:
  - https://docs.sibylline.group/pragma/guides/code-derived-architecture-graph
  - https://docs.sibylline.group/pragma/guides/six-static-boundary-gates
  - https://docs.sibylline.group/pragma/guides/multi-repo-estate-graph *(Preview)*

---

## Machine-Readable Page Access

Every documentation page is served as clean Markdown by appending \`/index.md\` to its URL (for example, \`https://docs.sibylline.group/quickstart/index.md\`).
`;

export const GET: APIRoute = () =>
  new Response(OVERVIEW, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
