# Writing Sibylline Docs

This document is the canonical authoring contract for `docs.sibylline.group` (`sibylline-labs/docs`). Read it before authoring or editing any page.

**Canonical positioning & buyer user stories:**
- Versioned evaluation manifest & protocol: [`eval/buyer-stories.json`](./eval/buyer-stories.json) and [`eval/cold-reader-protocol.md`](./eval/cold-reader-protocol.md)
- Linear positioning source: [`Public Docs User Stories // Positioning`](https://linear.app/sibylline/document/public-docs-user-stories-positioning-cb4dd3751d20) (`fd695cb2-91c8-4ad4-8bd0-d11608a349fa`)

---

## 1. Core Thesis: Go-to-Market Product, Not Internal Protocol Dump

Public documentation is a **go-to-market surface first**, serving two readers simultaneously:

1. **Human buyers and engineering leaders** (CTOs, VPs of Engineering, CISOs, Heads of Risk, Staff/Platform Engineers) evaluating whether Sibylline solves a painful operational problem without review bankruptcy, secret leaks, or context rot.
2. **Coding agents and external AI evaluators** (Claude Code, OpenCode, Cursor, Codex, Linear, and chat UIs fetching `/llms-overview.txt`, `/llms.txt`, and `/index.md`) that need clear outcomes in 1–2 fetches plus deterministic CLI/JSON/HAL contracts when executing.

Every page above the `Reference` tier must pass a simple test: **if a cold reader lands directly on this page with zero prior context, do they understand what failure this solves, how it works mechanically, and how to prove it in minutes?**

---

## 2. How We Tell a Story (Editorial Voice)

- **Write as scoped, with quiet confidence.** State clearly what the system does and guarantees. Never open hero sections or guides with defensive disclaimers or caveats; put genuine operational boundaries in the product's `Concepts → Known limitations` page.
- **Origin stories, never sales pitches.** Every product's first concept page is `Origin Story` (never `Why <Product>`). Tell the real engineering failure mode that forced the primitive into existence, why the obvious alternatives broke down at scale, and the structural insight behind the design.
- **Lead with the buyer outcome, then the mechanism, then proof.**
  - Bad: *"The Gates worker stores `gate-receipt@v3` rows in a per-org Durable Object SQLite database and projects them through `ProductCtx`."*
  - Good: *"Move PR verification off the coding agent's machine. CI evaluates your policy independently and records a SHA-bound receipt the authoring agent cannot forge or edit."*
- **Zero internal architecture leaks in buyer prose.** Never expose internal implementation details in product prose: no `Durable Object`, `SQLite` (except inside `/hera`, where users build on Cloudflare DO SQLite directly), `R2`, `ProductCtx`, `GA_PRODUCTS`, `packages/contracts`, internal repo paths, or internal PR/decision codes. Describe observable guarantees, boundaries, and contracts.
- **Dual-audience precision.** Humans scan crisp outcomes, Mermaid diagrams, and realistic terminal end states. Agents need exact `--json` payloads, stable error `slug:` keys, exit codes, and HAL `_links` recovery paths. Give both cleanly without turning buyer guides into wire-spec dumps.
- **No state or roadmap fluff in docs.** Describe how the product works today. Never write "coming soon", ticket numbers, internal team names, or deployment status commentary.

---

## 3. Canonical Buyer User Stories (`DOCS-US-1` – `DOCS-US-21`)

Every product pillar exists to nail specific buyer questions captured in the Linear positioning doc. When authoring a section, explicitly verify that a cold reader can answer every story mapped to your section directly from the pages you write:

### Formal Gates & Doctrine (`DOCS-US-1` – `DOCS-US-7`)
- **`DOCS-US-1` Off-machine tamper-proof verification:** Prove verification runs outside the agent's machine against pushed commits/artifacts so an agent can never self-approve or forge controls.
- **`DOCS-US-2` Dynamic org-wide policy propagation:** Define policy once and propagate structurally across laptops, CI, and cloud sandboxes without repo-by-repo PR churn.
- **`DOCS-US-3` Management-level scoping:** Scope postures, floors, overrides, and permitted behaviors per team, project, repo, or resource so sensitive teams stay locked down while experimental teams move fast.
- **`DOCS-US-4` Risk Management enforcement verification:** Prove policy is enforced (unwaivable org floors, monotonic ratchets, passkey-gated widening, emergency surface locks), not merely written down.
- **`DOCS-US-5` Session-free deliverable auditing:** Audit agentic deliverables from compact SHA-pinned receipts and retention archives without ingesting every coding session transcript across the company.
- **`DOCS-US-6` Guaranteed post-merge deliverables:** Explain how close-out obligations (docs/skills freshness, follow-up verification, SDK lifts, cleanup loops) are tracked and enforced so velocity doesn't leave abandoned chores.
- **`DOCS-US-7` Evidence-led journey off mandatory human review:** Provide a concrete graduation playbook from "every PR needs a human" to "low-risk changes merge automatically on verified receipts while high-risk one-way doors still require human sign-off" (including concrete low-risk examples like a small UI tweak or `# TODO` cleanup and GitHub branch-protection setup).

### Olympus MCP (`DOCS-US-8` – `DOCS-US-10`)
- **`DOCS-US-8` Zero-drift shared core skills:** One Streamable HTTP endpoint serving version-pinned core and org skills across Claude Code, OpenCode, Cursor, VS Code, Codex, and Linear with zero manual repo syncing.
- **`DOCS-US-9` Compromised/broken skill rotation:** Explain how org skill bundles version by content hash, how updated releases roll out cleanly, and what operational posture teams take for pin management and rotation (keep caveats honest in `Known limitations`).
- **`DOCS-US-10` Small & weak model reliability:** Frame HAL `_links` (`_links.next`, `_links.auth`), `structuredContent` mirroring, strict JSON schemas (`additionalProperties: false`), and progressive skill disclosure explicitly around making smaller, cheaper models execute multi-step workflows reliably.

### Socrates & Ambient Lore (`DOCS-US-11` – `DOCS-US-13`)
- **`DOCS-US-11` Anti-rot decisions, assumptions & NFRs without PM hygiene:** Show how decisions, key assumptions, and NFRs stay current inside Linear through daily coalesced review Epics and conflict checks—even when nobody manually grooms docs.
- **`DOCS-US-12` Anthropological moat (Ambient Lore ↔ Socrates):** Clearly connect Socrates (formal architectural memory) with Ambient Lore (unwritten team taste, house idioms, and pre-build precedent injection) in **both** sections so buyers see the complete cultural-memory loop.
- **`DOCS-US-13` Human-governed audit trail:** Prove authenticated humans deliberate and approve every living-doc change from an immutable history with zero silent AI overwrites or bot auto-closes.

### Event Bus (`DOCS-US-14` – `DOCS-US-17`)
- **`DOCS-US-14` Reliable fleet coordination at scale:** Show parallel agent coordination across laptops, harnesses, and cloud sandboxes via durable subscriptions, idempotent publish/ack, Agent Channels, and non-waking Duck notices.
- **`DOCS-US-15` Fleet coordination policy & auditability:** Explain wake standing (who can wake whom), sandbox leases, outbound secret refusal, and envelope archives vs. ephemeral channel boundaries.
- **`DOCS-US-16` Replacing brittle long polling:** Contrast `429` retry storms and laptop-sleep blindness against persistent WebSocket push + explicit `ack` + replay cursors.
- **`DOCS-US-17` Concrete event-driven workflows unlocked:** Provide real, worked end-to-end recipes (Logfire alert triage, PR review wakes, merge-train reactions, shared-failure Duck broadcasts) showing immediate ROI.

### Mandate (`DOCS-US-18` – `DOCS-US-21`)
- **`DOCS-US-18` Preventing catastrophe once a tool call executes:** Show runnable middleware/verifier code enforcing cryptographic parameter bounds (`max_amount`, resource, method, host) right before side effects execute.
- **`DOCS-US-19` Delegated coordinator authority:** Show runnable code where a coordinator strictly narrows (`narrows()`) a parent mandate when handing work to sub-agents across processes.
- **`DOCS-US-20` Instant full-chain revocation:** Contrast stateless offline Tier 1 TTL bounds with hosted Tier 2 instant subtree revocation and bounded payment spend (`reserve`/`capture`/`release`).
- **`DOCS-US-21` Human certainty at approval time:** Show the plain-English intent rendering (`describeMandateScope()`), `sign_url` approval UX, and cryptographic binding of caps, expiry, and delegation depth to WebAuthn `UP=1`/`UV=1`.

---

## 4. Page Type Blueprints

Every page in the IA fits one of six page types. Follow its structure and depth target:

| Page type | Target length | Required anatomy | Never include |
|---|---|---|---|
| **Product Overview** (`/<product>/index.mdx`) | 250–400 words | Outcome opening → 3–4 crisp capability bullets → optional compact Mermaid diagram (≤7 nodes) → `<CardGrid>` of 4 `<LinkCard>` doors (Quickstart, Origin Story, Top Guide, Reference). | Wire schemas, long flag tables, exhaustive caveats. |
| **Quickstart** (`/<product>/quickstart.mdx`) | 350–650 words | 1-line install/connect pointer → `**End state:** ...` → 3–4 `<Steps>` with `<Step agent>` on AI-run steps + `Example output` after every read/inspect command → `<CopyPrompt>` handoff → 2–3 next links. | Full install plumbing (belongs in Install & connect), walls of theory. |
| **Outcome Guide** (`/guides/<slug>.mdx`) | 700–1,200 words | Concrete failure mode & outcome → mental-model flow (Mermaid diagram where helpful) → step-by-step `<Steps>` walkthrough with real commands, config files, `<Step agent>`, and `Example output` → Verification check ("How to confirm it's working") → Rollout / next steps. | Hand-wavy summaries without real commands/configs; raw flag dumps. |
| **Origin Story** (`/<product>/concepts/origin-story.mdx`) | 450–750 words | The operational failure we hit → why common workarounds fail → the structural design choice → how it connects to the rest of the stack. | Marketing buzzwords, "Why choose us" pitch tables. |
| **Concept Deep Dive** (`/<product>/concepts/<slug>.mdx`) | 550–1,000 words | Clear mental model → invariants & lifecycle (Mermaid diagram where clarifying) → concrete worked example → edge cases & cross-links to Reference. | Unverified guesses about internal storage. |
| **Known Limitations** (`/<product>/concepts/known-limitations.mdx`) | 200–450 words | Honest operational caps, payload/rate bounds, and explicit non-goals grouped into 2–3 clear sections. | Security features/guarantees (HTTPS, fail-closed auth, secret redaction) or trivial bugs. |
| **Reference** (`/<product>/reference/<slug>.mdx`) | Complete, scannable | Stream/contract overview → crisp tables (vertical bullet lists in multi-item cells) → exact verified flags, JSON schemas, exit codes, HAL `_links`, error slugs with concrete fixes. | Unverified flags, internal-only CLI verbs, walls of unformatted text. |
| **Security / Architecture / Platform** (`/security/*`, `/platform/*`) | 500–1,000 words | Buyer/CISO-ready explanation → Mermaid trust-boundary or data-flow diagram → exact guarantees, custody boundaries, and verifiable proofs → links to related product docs. | Internal worker/DO jargon, unsubstantiated compliance claims. |

---

## 5. Components, Formatting & Visual Craft (ZERO New Components)

Compose **exclusively** from the registered MDX components in `src/components.ts` — **never create new `.astro`/`.tsx` components, never add CSS classes or custom tokens, and never modify `src/sidebar.ts`, `src/styles/*`, or `astro.config.ts` while authoring copy.**

### Available MDX globals (no `import` needed)
- **Layout & Cards:** `<Card>`, `<CardGrid>`, `<LinkCard>`, `<LinkButton>`
- **Walkthroughs:** `<Steps>`, `<Step title="..." [agent] [agentTip="..."]>`
- **Callouts & Accordions:** `<Aside type="note|tip|caution|danger" title="...">`, `<AccordionGroup>`, `<Accordion>`, `<AccordionTrigger>`, `<AccordionContent>`
- **Code & Tabs:** `<Tabs syncKey="...">`, `<TabItem label="...">`, `<CodeGroup>`, `<PackageManagers>`, `<FileTree>`
- **Prompts, URLs & Marks:** `<CopyPrompt [label="..."] text="..." />`, `<CopyUrl url="https://..." [block] />`, `<HeroAgentPrompt />`, `<AgentLogos />`, `<AgentMark agent="..." />`, `<ProductMark product="..." />`, `<Badge text="..." variant="default|info|success|warning|danger" />`

### Strict Formatting Rules
1. **Outcome-driven `description:` frontmatter.** Every page's `description:` states the **outcome and why** in one sharp sentence (never "Covers X, Y, and Z"). Never repeat the page H1 in the body.
2. **Mark agent-run steps with `<Step title="..." agent>`.** Whenever a step's command is typically executed by a coding agent rather than typed manually by a human (e.g. `eris socrates consult/classify/submit`, `eris yak issue/suggest`, `eris bus subscribe/ack/duck`, `lore check`, MCP tool calls, `eris whoami --json`), pass `agent` on `<Step>` so the unboxed agent icon and hover tooltip render to the left of the step number badge.
3. **Show example output for every read/inspect command.** Whenever a quickstart or guide shows a read/inspect/verify command, immediately follow it with a concise, realistic ```` ```text title="Example output" ```` or ```` ```json title="Example output" ```` block using fictional workspace data (`acme`, `Acme Payments`, `PAY-12`).
4. **Never use comma-separated lists inside table cells.** Any table cell holding multiple flags, subcommands, clients, or items must render a vertical bullet list: `<ul><li><code>--flag-a</code></li><li><code>--flag-b</code></li></ul>`.
5. **Inline URLs auto-copy.** Write URLs in normal backticks (`` `https://mcp.sibylline.group/mcp` ``) — the build pipeline automatically places a one-click copy icon to the left of every inline URL. Use `<CopyUrl url="..." block />` for standalone full-width URL rows.
6. **Tips use `<Aside type="tip">`.** Never write a bare `## Tip:` heading followed by prose/code; wrap tips in `<Aside type="tip" title="...">...</Aside>`.
7. **Prevent horizontal code scrolling.** Format JSON/TOML/YAML across multiple lines and wrap long CLI invocations with `\` so code lines stay under ~76 characters where possible.
8. **Mermaid diagrams.** Always use `<pre class="mermaid">{`flowchart LR\n  ...\n`}</pre>`. Keep diagrams focused (≤8 nodes, clean short labels, zero clutter).
9. **MDX placeholder escaping.** Always wrap `<id>`, `<org>`, `{slug}`, and similar placeholders in prose and tables inside backticks (`` `<id>` ``) so MDX does not parse them as JSX tags or expressions.
10. **Preview badges.** Never add `Preview` labels to sidebar entries or index lists. Only note Preview status calmly on the product's own overview or `Known limitations` page when relevant.

---

## 6. Verification & Ground-Truth Discipline

Before declaring any section complete:

1. **Verify every technical claim against real source.** Check public CLI commands, flags, exit codes, JSON payloads, TypeScript exports, and limits against the actual public repositories and existing `origin/main` docs — never invent a flag, subcommand, endpoint, or config field.
2. **Keep the public surface clean.** Zero secrets, zero private repo names (`sibylline-advisory`), zero internal tracker keys (`SKW-`, `ENG-`, `HYP-`, etc.), zero `example.com` placeholders (use `acme.dev` / `acme` / `PAY-12`).
3. **Run the verification gates:**
   - `bun run scrub` — `0 findings`
   - `bun run audit:docs --check` — structural IA grammar, single-line badge-free sidebar, zero internal architecture leaks, `@sibylline-labs/ui` composition, `/llms-overview.txt` byte budget (`<= 32 KiB`), and live buyer-story routes all green
   - `bun run check:cli` — every `eris` invocation verified against the public Eris CLI registry
   - `bun run typecheck` — `0 errors`
   - `bun run build` — full static build + Pagefind index green
   - `bun run check:nimbus` — `Authoring ✓ ok` (validates every MDX component and every internal link)

---

## 7. Structural Iteration Process (Known-Good Base)

Every substantive docs iteration follows the same 5-stage loop so we improve empirically from a known-good base without IA drift or visual regression:

1. **Measure the baseline first.**
   - Run `bun run audit:docs --json` to capture corpus counts, page-tier ratios, `<Step agent>` / `Example output` coverage, and `/llms-overview.txt` byte size.
   - Run the bounded 5-fetch cold-reader suite defined in [`eval/cold-reader-protocol.md`](./eval/cold-reader-protocol.md) against [`eval/buyer-stories.json`](./eval/buyer-stories.json). Classify every `PARTIAL` or `FAIL` explicitly as either a **Docs / IA / Discovery Gap** (fix here) or a **Product / Control-Plane Gap** (keep honest in `Known limitations` and route to the product repository).
2. **Shape Information Architecture before rewriting copy.**
   - Keep the 3-zone Platform sidebar in `src/sidebar.ts` (`Start Here` → 1-line reorderable `PRODUCT_BLOCKS` → bottom Architecture / Security / Threat Model / Platform / Agent Resources) and isolated top-bar docspaces (`Mandate`, `Pragma`, `Hera`, `API`).
   - Every product block follows the 5-slot grammar: `Overview` → `Quickstart` → `3` Champion Guides → collapsed `Concepts` (`Origin Story` first, `Known limitations` last) → collapsed `Reference`.
   - Keep every sidebar row single-line (`<= 24` chars) and badge-free. Whenever any existing URL moves or consolidates, add both slashless and trailing-slash `301` entries in `public/_redirects` (validated by `test/redirects.test.ts`).
3. **Compose UI strictly from `@sibylline-labs/ui`.**
   - Pull all tokens, typography classes (`.type-*`), and primitives (`Card`, `Badge`, `buttonVariants`) from `@sibylline-labs/ui`—never invent custom tokens, custom utility classes, or `rounded-full` pill buttons/badges.
   - When running a local visual design review pass (for example with an ephemeral local annotation overlay), keep the tooling strictly local and remove it before opening a PR (`audit-docs` blocks committed dev-only review toolbars).
4. **Author pages & keep single-fetch discovery synchronized.**
   - Follow Section 4 blueprints and Section 5 formatting rules with zero new components.
   - Whenever product capabilities, top guides, or routes change, update `src/lib/llms-content.ts` (which backs `/llms-overview.txt` and `/llms.txt`) and `eval/buyer-stories.json` in the same PR so external AI evaluators stay within the `<= 32 KiB` single-fetch budget with zero dead links.
5. **Verify, ship, and re-evaluate.**
   - Run the full pipeline (`bun scripts/ci.ts`) and ensure GitHub `docs` and `docs-policy@2` checks pass.
   - Deploy static assets to `https://docs.sibylline.group` via `bun run deploy` (`cf deploy dist`), smoke-test key routes for HTTP 200, and re-run affected cold-reader pillars from `eval/cold-reader-protocol.md` to confirm the score delta live.
