/**
 * Single-source text payloads for `/llms-overview.txt` and the curated
 * header of `/llms.txt`. Kept in a pure zero-dependency module so build-free
 * structural audits and CI gates can verify size budgets and internal URLs
 * without bundling Astro.
 */

export const LLMS_CURATED_HEADER = `# Sibylline Labs Documentation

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

export const LLMS_OVERVIEW = `# Sibylline Stack Overview

> Single-fetch plain-English reference for Sibylline Labs open-source wedges and Olympus Cloud infrastructure. Answers all core buyer, security, architecture, and evaluation questions without requiring extra index hops.

- Docs site: https://docs.sibylline.group
- Dashboard: https://dash.sibylline.group
- MCP endpoint (coding agents, Lazy Auth): https://mcp.sibylline.group/mcp
- MCP endpoint (Linear, Claude web/mobile, upfront OAuth): https://mcp.sibylline.group/org/mcp
- Agent setup bootstrap: https://docs.sibylline.group/setup.md
- Full page index: https://docs.sibylline.group/llms.txt
- Complete docs corpus: https://docs.sibylline.group/llms-full.txt

---

## What Sibylline Solves

Engineering teams running parallel coding agents (Claude Code, OpenCode, Cursor, VS Code, Codex, and Linear coding workers) hit six operational walls at scale:

1. **Review bankruptcy & spoofable local checks** — agents claim checks passed on their own machine, while humans drown reviewing every trivial PR.
2. **Skill drift & fragile small models** — local skill repos fork across laptops, broken skills linger, and smaller/cheaper models derail on multi-step tool calls.
3. **Rotting decisions & missing team taste** — architectural decisions, assumptions, and NFRs go stale in markdown while unwritten team conventions never reach agents before they build.
4. **Polling storms & uncoordinated fleets** — agents burn API rate limits polling Linear and GitHub, go blind across laptop sleep, duplicate work, or wake each other uncontrollably.
5. **Credential leaks & broad tool-call blast radius** — long-lived API tokens sit inside agent sandboxes or grant unrestricted write access once a tool call executes.
6. **Invisible tooling friction** — broken hooks, stale docs, and harness bugs stall parallel sessions silently without structured triage.

Sibylline solves these with **modular, standalone open-source wedges** (MIT / Apache-2.0, zero account required locally or in CI) paired with **Olympus Cloud** services that share isolated per-org state across an engineering team. Everything anchors in tools teams already use—GitHub, Linear, Slack, Executor, and Logfire—with zero shadow issue trackers.

---

## Quickstart in 5 Minutes

### Path A: Connect over MCP (Zero install, zero sign-in)

Public skills require no account and no local install:

- **Claude Code**: \`claude mcp add --transport http sibylline https://mcp.sibylline.group/mcp\`
- **OpenCode**: \`opencode mcp add sibylline --url https://mcp.sibylline.group/mcp --global\`
- **Cursor** (\`~/.cursor/mcp.json\`): \`{ "mcpServers": { "sibylline": { "url": "https://mcp.sibylline.group/mcp" } } }\`
- **VS Code** (\`.vscode/mcp.json\`): \`{ "mcpServers": { "sibylline": { "type": "http", "url": "https://mcp.sibylline.group/mcp" } } }\`
- **Codex** (\`~/.codex/config.toml\`): \`[mcp_servers.sibylline]\\nurl = "https://mcp.sibylline.group/mcp"\`
- **Linear & Claude web/mobile**: use \`https://mcp.sibylline.group/org/mcp\` so OAuth completes upfront during connector setup.

Call \`public_catalog\` anonymously to verify the connection. Calling any protected tool triggers OAuth 2.1 PKCE once (Lazy Auth).
Setup guide: https://docs.sibylline.group/agent-setup

### Path B: Install the Eris CLI (Local terminal & Workbench)

Requires Bun 1.4.4 or later:

\`\`\`sh
bun add -g @sibylline-labs/eris@latest
eris login
eris whoami --json
\`\`\`

\`eris login\` uses an RFC 8628 browser device flow so agents never handle passwords or static API keys. Sign in at https://dash.sibylline.group with **GitHub** (creates a personal org immediately; no Linear required) or **Linear** (provisions an isolated org mapped 1:1 to your workspace).
Root quickstart: https://docs.sibylline.group/quickstart

---

## Buyer Outcomes & How Each Pillar Works

### 1. Formal Gates & Doctrine — Off-Machine Verification, Policy & Graduated Review

- **Off-machine tamper-proof verification**: Gate verification runs outside the coding agent's machine in CI (\`gates-action@v2\`) against pushed commit SHAs and immutable build artifacts. CI authenticates with a \`GET\`-only verification token and records SHA-bound receipts that the authoring agent cannot forge, edit, or self-approve.
  - Guide: https://docs.sibylline.group/guides/off-machine-pr-verification
  - Threat model: https://docs.sibylline.group/security/off-agent-verification
- **Dynamic org-wide policy propagation**: Define engineering policy once as an org doctrine bundle and propagate it structurally across laptops, CI workflows, and cloud sandboxes via versioned bundles and push notifications—policy updates take effect without repo-by-repo PR churn.
  - Guide: https://docs.sibylline.group/guides/org-policy-and-team-scoping
- **Management-level scoping**: Scope policy postures, safety floors, overrides, and permitted behaviors per team, project, repository, or resource surface so regulated or production-critical teams stay strictly locked down while experimental teams move fast.
  - Concepts: https://docs.sibylline.group/gates/concepts/doctrines-and-floors
- **Risk Management enforcement verification**: Prove policy is enforced rather than merely documented. Org-level safety floors are unwaivable by downstream teams, monotonic ratchets prevent silent weakening of controls, widening a policy floor requires WebAuthn passkey authorization, and emergency surface locks freeze high-risk surfaces immediately.
  - Proofs & receipts: https://docs.sibylline.group/security/proofs-and-receipts
- **Session-free deliverable auditing**: Risk and audit leads verify agentic deliverables from compact SHA-pinned receipts, bounded artifact snapshots, and 1-year / 3-year / 7-year retention archives—without ingesting or storing raw coding-session transcripts across the company.
  - Audit & archive: https://docs.sibylline.group/security/audit-and-archive
- **Guaranteed post-merge deliverables**: Track and enforce close-out obligations—documentation and skill freshness, SDK lifts, cleanup loops, and follow-up verification—so high merge velocity does not leave a wake of abandoned chores.
  - Reference: https://docs.sibylline.group/gates/reference/receipts-and-doctrine
- **Evidence-led journey off mandatory human review**: Graduate incrementally from "every PR needs a human" to risk-tiered autonomy. Low-risk, easily reversible changes (such as a small UI component tweak or cleaning up a \`# TODO\`) merge safely via GitHub branch protection once off-machine receipts pass, while high-risk one-way doors (schema migrations, auth boundaries, billing) remain gated on human sign-off.
  - Guide: https://docs.sibylline.group/guides/graduated-human-review
  - Origin Story: https://docs.sibylline.group/gates/concepts/origin-story

### 2. Olympus MCP — Shared Skills, Rotation & Small-Model Reliability

- **Zero-drift shared core skills**: One central Streamable HTTP endpoint (\`https://mcp.sibylline.group/mcp\`, plus \`/org/mcp\` for upfront-OAuth clients) serves version-pinned core and org skills across Claude Code, OpenCode, Cursor, VS Code, Codex, and Linear—eliminating forked skill repos, stale local symlinks, and manual git pulls.
  - Guide: https://docs.sibylline.group/guides/shared-zero-drift-skills
- **Compromised or broken skill rotation**: Org skill bundles are versioned by content hash so updated releases roll out centrally across connected clients without local reinstalls. Pin management, cache horizons, and operational rotation posture are documented transparently so security teams know exact propagation boundaries.
  - Guide: https://docs.sibylline.group/guides/instant-skill-rotation
  - Known limitations: https://docs.sibylline.group/mcp/concepts/known-limitations
- **Small & weak model execution reliability**: Every MCP tool response pairs strict JSON Schema validation (\`additionalProperties: false\`) with hypermedia HAL \`_links\` (\`_links.next\` carrying the exact next \`tool\`, \`args\`, and \`why\`, plus \`_links.auth\` for step-up flows), mirrors \`structuredContent\` to text, and supports progressive skill disclosure. Smaller, cheaper models follow explicit state transitions instead of guessing arguments—reserving frontier model spend for hard reasoning.
  - Guide: https://docs.sibylline.group/guides/steer-smaller-models-hal
  - HAL steering: https://docs.sibylline.group/mcp/concepts/hal-steering
  - Origin Story: https://docs.sibylline.group/mcp/concepts/origin-story

### 3. Socrates & Ambient Lore — Anti-Rot Memory, Cultural Moat & Human Auditability

- **Anti-rot decisions, assumptions & NFRs without PM hygiene**: Socrates keeps architectural decisions, key assumptions, and non-functional requirements (NFRs) current inside Linear living docs. Agents consult Canon before planning and propose updates that coalesce into daily review Epics outside Triage, run automated conflict checks, and periodically synthesize Canon—so context stays fresh even when nobody manually grooms docs.
  - Guides: https://docs.sibylline.group/guides/stop-rotting-decisions and https://docs.sibylline.group/guides/anti-rot-nfrs-without-pm-hygiene
- **Anthropological moat (Ambient Lore <-> Socrates)**: Formal architectural rules alone are not enough—senior engineers also carry unwritten taste, UX reflexes, and house idioms. **Ambient Lore** captures those unwritten team reflexes (with Chatham House safety and Slack posture controls) and injects relevant cross-repo precedent *before* an agent starts building. Recurring precedent in Ambient Lore graduates directly into formally reviewed **Socrates** Canon, closing the cultural-memory loop so agents behave like native teammates rather than literal spec readers.
  - Guides: https://docs.sibylline.group/guides/capture-unwritten-team-reflexes, https://docs.sibylline.group/guides/inject-precedent-pre-build, and https://docs.sibylline.group/guides/ambient-slack-and-canon-graduation
  - Bridge concept: https://docs.sibylline.group/lore/concepts/socrates-and-lore
- **Human-governed audit trail (zero silent AI overwrites)**: Every living-doc projection in Linear is derived deterministically from an immutable audit history. Authenticated humans deliberate and approve or reject every candidate in structured review Epics; bot auto-closes and silent AI rewrites are structurally rejected, and every accepted rule traces back to its approving human comment.
  - Guide: https://docs.sibylline.group/guides/human-governed-decision-audit
  - Audit projection: https://docs.sibylline.group/socrates/concepts/audit-log-projection
  - Origin Stories: https://docs.sibylline.group/socrates/concepts/origin-story and https://docs.sibylline.group/lore/concepts/origin-story

### 4. Event Bus — Fleet Coordination, Policy/Audit & Killing Long Polling

- **Reliable distributed fleet coordination at scale**: Coordinate parallel coding agents across developer laptops, local harnesses, and cloud sandboxes via durable subscriptions, idempotent publish/ack, **Agent Channels** for peer-to-peer coordination, and non-waking **Duck** notices that broadcast shared failures across sessions without triggering wake storms.
  - Guide: https://docs.sibylline.group/guides/fleet-coordination-channels-and-duck
- **Fleet coordination policy & auditability**: Enforceable wake standing controls which actors and channels may wake which sessions; cloud sandboxes receive scoped one-time leases; outbound secret-prefix refusal blocks accidental credential leaks before publish; and docs clearly distinguish archived typed event envelopes from ephemeral 24-hour peer channels.
  - Concepts: https://docs.sibylline.group/bus/concepts/standing-and-leases
  - Known limitations: https://docs.sibylline.group/bus/concepts/known-limitations
- **Replacing brittle long polling**: Eliminate GitHub/Linear \`429\` rate-limit storms, blind polling intervals, and laptop-sleep gaps with persistent WebSocket push delivery, explicit client \`ack\`, and durable replay cursors that resume cleanly after disconnects or sleep.
  - Guide: https://docs.sibylline.group/guides/replace-polling-with-push-events
- **Concrete event-driven workflows unlocked**: Worked end-to-end recipes show immediate ROI: automated Logfire alert triage, PR review wakes, merge-train reactions, and shared-failure Duck broadcasts across active sessions.
  - Guide: https://docs.sibylline.group/guides/event-driven-agent-workflows
  - Origin Story: https://docs.sibylline.group/bus/concepts/origin-story

### 5. Cloud Agents — Zero-Secret Firecracker Sandboxes & Live Teleport

- **Zero-secret Firecracker microVMs**: Untrusted agent code runs inside hardware-isolated Firecracker microVMs where real API keys and git tokens never enter disk or environment variables. Outbound network traffic passes through an allowlisted egress proxy that attaches credentials outside the VM, and git pushes are constrained to draft pull requests with bounded wall-clock and spend limits.
  - Guide: https://docs.sibylline.group/guides/zero-secret-cloud-sandboxes
  - Security model: https://docs.sibylline.group/security/zero-secret-sandboxes
- **Live dirty-worktree Teleport & triggered runs**: Move an active coding session—including uncommitted local edits—seamlessly between your laptop, a BYO server, and Olympus Cloud, or trigger isolated cloud runs directly from webhooks and tracker events.
  - Guides: https://docs.sibylline.group/guides/teleport-live-worktree and https://docs.sibylline.group/guides/event-triggered-cloud-runs
  - Origin Story: https://docs.sibylline.group/cloud-agents/concepts/origin-story

### 6. Mandate (MIT) — Runtime Tool-Call Bounds, Delegation & Human Certainty

- **Preventing catastrophe once a tool call executes**: Replace broad API bearer tokens with short-lived, cryptographically signed capabilities verified in middleware right before side effects execute—enforcing hard parameter bounds (\`max_amount\`, resource, HTTP method, host) and HTTP Proof-of-Possession (PoP) so a compromised tool call cannot exceed its ceiling.
  - Guide: https://docs.sibylline.group/mandate/guides/bound-tool-call-blast-radius
  - SDK & middleware: https://docs.sibylline.group/mandate/reference/sdk-and-middleware
- **Delegated coordinator authority**: A coordinating agent can delegate scoped authority to sub-agents across processes using the \`narrows()\` lattice—every child mandate is cryptographically verified to be strictly narrower than (or equal to) its parent and can never widen scope, spend, or TTL.
  - Guide: https://docs.sibylline.group/mandate/guides/delegate-coordinator-authority
  - Lattice concepts: https://docs.sibylline.group/mandate/concepts/narrows-lattice
- **Instant full-chain revocation & bounded payments**: Compare stateless offline **Tier 1** verification (bounded by short TTLs with zero network hop) against hosted **Tier 2** verification, which provides instant full-subtree revocation (revoking a root invalidates every descendant immediately) plus atomic bounded payment spend (\`reserve\` / \`capture\` / \`release\`).
  - Guide: https://docs.sibylline.group/mandate/guides/chain-revocation-and-payments
  - Tiers & PoP: https://docs.sibylline.group/mandate/concepts/tiers-and-pop
- **Human certainty at approval time**: Before a human taps Touch ID / Face ID / hardware passkey, \`describeMandateScope()\` renders the exact scope, spend cap, expiry, and delegation depth in plain English on the \`sign_url\` approval page, cryptographically binding that exact intent to WebAuthn \`UP=1\` / \`UV=1\` presence and verification.
  - Interactive Passkey Playground: https://docs.sibylline.group/mandate/playground
  - Origin Story: https://docs.sibylline.group/mandate/concepts/origin-story

### 7. Eris CLI, Yaks, Pragma & Hera Framework

- **Eris CLI (Apache-2.0)**: Unified local CLI (\`@sibylline-labs/eris\`) composing product plugins, workspace health diagnostics (\`eris doctor\`), and dual-cockpit Linear Workbench setup.
  - Overview: https://docs.sibylline.group/eris · Origin Story: https://docs.sibylline.group/eris/concepts/origin-story
- **Yaks**: Non-blocking mid-run friction telemetry with local Gitleaks secret redaction before egress, automatic deduplication of swarm reports into Linear Triage, and automatic separation of internal repo friction from upstream vendor issues (\`--vendor\`).
  - Overview: https://docs.sibylline.group/yaks · Origin Story: https://docs.sibylline.group/yaks/concepts/origin-story
- **Pragma (MIT)**: Derives a live typed state-machine architecture graph directly from annotations in TypeScript and Python code, enforces six static boundary gates in CI (boundary, mint, trust, contract, posture, coherence), and posts Mermaid diffs on pull requests.
  - Overview: https://docs.sibylline.group/pragma · Compromise Lab: https://docs.sibylline.group/pragma/compromise-lab · Origin Story: https://docs.sibylline.group/pragma/concepts/origin-story
- **Hera Framework (MIT)**: Effect v4 runtime for Cloudflare Workers, stateful edge services, declarative state machines, outboxes, and CLIs.
  - Overview: https://docs.sibylline.group/hera

---

## Product & Docspace Map

| Product / Docspace | License / Model | Primary Outcome | Docs |
| --- | --- | --- | --- |
| **Eris CLI** | Apache-2.0 | Local CLI, workspace diagnostics, and dual-cockpit Linear Workbench setup. | https://docs.sibylline.group/eris |
| **Socrates** | Olympus Cloud | Human-governed architectural memory, Org Canon, and anti-rot NFRs in Linear. | https://docs.sibylline.group/socrates |
| **Formal Gates** | Apache-2.0 + Cloud | Off-machine PR verification, org policy floors, SHA-bound receipts, and graduated review. | https://docs.sibylline.group/gates |
| **Event Bus** | MIT + Cloud | Push events from Linear/GitHub/Logfire/Executor, replay cursors, Channels, and Duck. | https://docs.sibylline.group/bus |
| **Yaks** | Olympus Cloud | Locally redacted friction telemetry deduplicated into Linear Triage and vendor queues. | https://docs.sibylline.group/yaks |
| **Cloud Agents** | Olympus Cloud | Zero-secret Firecracker microVMs, allowlisted egress brokering, and live Teleport. | https://docs.sibylline.group/cloud-agents |
| **Ambient Lore** | Olympus Cloud | Unwritten team taste, reflexes, and cross-repo precedent injected before agents build. | https://docs.sibylline.group/lore |
| **Olympus MCP** | Olympus Cloud | Zero-install shared skills, OAuth 2.1 Lazy Auth, and HAL \`_links\` small-model steering. | https://docs.sibylline.group/mcp |
| **Mandate** | MIT + Cloud | Passkey-rooted delegation, \`narrows()\` lattice, HTTP PoP, subtree revocation, payments. | https://docs.sibylline.group/mandate |
| **Pragma** | MIT | Code-derived architecture graphs, 6 static CI boundary gates, and PR Mermaid diffs. | https://docs.sibylline.group/pragma |
| **Hera Framework** | MIT | Effect v4 runtime for Cloudflare Workers, stateful edge services, and CLIs. | https://docs.sibylline.group/hera |

### API References

- **Socrates API Reference**: https://docs.sibylline.group/api
- **Mandate OpenAPI Reference**: https://docs.sibylline.group/mandate-api

---

## Architecture, Security & Trust Model

- **Bounded contexts**: Each Olympus product runs as an isolated service owning its own state, secrets, and verification. The edge gateway only authenticates, routes, and hands off—holding no external vendor keys or domain logic.
- **Control plane vs. data plane**: Organization identity, members, sessions, and platform token custody are isolated from product data planes.
- **Zero-secret sandboxes**: Cloud Agents execute untrusted code inside hardware-isolated microVMs with zero long-lived credentials inside the VM; an external egress proxy attaches credentials only on allowlisted destinations.
- **Local redaction before egress**: Yaks runs local Gitleaks and pattern-based secret redaction on the developer's host before telemetry leaves the machine.
- **Off-agent verification**: Formal Gates evaluates PR claims off the coding agent's machine and pins receipts to exact pushed commit SHAs.
- **Multi-provider identity**: Sign in with GitHub or Linear. Event Bus, Mandate, and Ambient Lore work with GitHub sign-in alone; Socrates, Yaks, and hosted Formal Gates connect directly to Linear workspaces.

Security index:
- System topology: https://docs.sibylline.group/security/topology
- Control plane vs. data plane: https://docs.sibylline.group/security/planes
- Trust boundaries: https://docs.sibylline.group/security/trust-boundaries
- Data protection: https://docs.sibylline.group/security/data-protection
- Zero-secret sandboxes: https://docs.sibylline.group/security/zero-secret-sandboxes
- Key & secret custody: https://docs.sibylline.group/security/secret-custody
- Local redaction & Gitleaks: https://docs.sibylline.group/security/redaction
- Off-agent verification: https://docs.sibylline.group/security/off-agent-verification
- Proofs & receipts: https://docs.sibylline.group/security/proofs-and-receipts
- Audit & archive: https://docs.sibylline.group/security/audit-and-archive
- Vulnerability disclosure: https://docs.sibylline.group/security/disclosure

---

## Pricing Summary

On every priced Olympus Cloud product, the **first 3 active seats are free** on both the Always-On Free Tier and paid plans. Teams pay only for seats #4 and above, with automatic bundle discounts across multiple products. All open-source wedges (\`eris\`, \`gates-action@v2\`, \`mandate\`, \`pragma\`, \`hera\`) are free under MIT or Apache-2.0 with zero account required.

Full details: https://docs.sibylline.group/platform/pricing

---

## Complete Guide Directory (30 Guides)

- **Eris CLI**:
  - https://docs.sibylline.group/guides/eris-install-and-connect
  - https://docs.sibylline.group/guides/eris-dual-cockpit-workbench
  - https://docs.sibylline.group/guides/eris-workspace-health-and-ci
- **Socrates**:
  - https://docs.sibylline.group/guides/stop-rotting-decisions
  - https://docs.sibylline.group/guides/anti-rot-nfrs-without-pm-hygiene
  - https://docs.sibylline.group/guides/human-governed-decision-audit
- **Formal Gates**:
  - https://docs.sibylline.group/guides/off-machine-pr-verification
  - https://docs.sibylline.group/guides/org-policy-and-team-scoping
  - https://docs.sibylline.group/guides/graduated-human-review
- **Event Bus**:
  - https://docs.sibylline.group/guides/replace-polling-with-push-events
  - https://docs.sibylline.group/guides/fleet-coordination-channels-and-duck
  - https://docs.sibylline.group/guides/event-driven-agent-workflows
- **Yaks**:
  - https://docs.sibylline.group/guides/capture-friction-mid-run
  - https://docs.sibylline.group/guides/deduplicate-swarm-triage
  - https://docs.sibylline.group/guides/vendor-friction-routing
- **Cloud Agents**:
  - https://docs.sibylline.group/guides/teleport-live-worktree
  - https://docs.sibylline.group/guides/zero-secret-cloud-sandboxes
  - https://docs.sibylline.group/guides/event-triggered-cloud-runs
- **Ambient Lore**:
  - https://docs.sibylline.group/guides/capture-unwritten-team-reflexes
  - https://docs.sibylline.group/guides/inject-precedent-pre-build
  - https://docs.sibylline.group/guides/ambient-slack-and-canon-graduation
- **Olympus MCP**:
  - https://docs.sibylline.group/guides/shared-zero-drift-skills
  - https://docs.sibylline.group/guides/instant-skill-rotation
  - https://docs.sibylline.group/guides/steer-smaller-models-hal
- **Mandate**:
  - https://docs.sibylline.group/mandate/guides/bound-tool-call-blast-radius
  - https://docs.sibylline.group/mandate/guides/delegate-coordinator-authority
  - https://docs.sibylline.group/mandate/guides/chain-revocation-and-payments
- **Pragma**:
  - https://docs.sibylline.group/pragma/guides/code-derived-architecture-graph
  - https://docs.sibylline.group/pragma/guides/six-static-boundary-gates
  - https://docs.sibylline.group/pragma/guides/multi-repo-estate-graph

---

## Machine-Readable Page Access

Every documentation page is served as clean Markdown by appending \`/index.md\` to its URL (for example, \`https://docs.sibylline.group/quickstart/index.md\`).
`;
