# Reviewing Sibylline Docs

Check every change against these bars. [`WRITING-DOCS.md`](./WRITING-DOCS.md) holds the canonical editorial, IA, and iteration contract; [`AGENT.md`](./AGENT.md) holds site plumbing; [`eval/buyer-stories.json`](./eval/buyer-stories.json) and [`eval/cold-reader-protocol.md`](./eval/cold-reader-protocol.md) hold the 21-story cold-reader evaluation bar.

## Public surface & editorial hygiene

- No private tracker keys, private repositories, internal-only tools, customer names, or legacy project names in authored docs, eval manifests, skills, API specs, or built output (`bun run scrub`).
- A secret, token, or credential never appears in a page, an example, or a log.
- Buyer-facing prose outside `/hera` never leaks internal platform implementation terms (`Durable Object`, `SQLite`, `ProductCtx`, `GA_PRODUCTS`, `PRICED_PRODUCTS`, `packages/contracts`, `WorkerEntrypoint`, etc.) (`bun run audit:docs --check`).
- Every non-Hera page declares an outcome-driven `description:` (never `"Covers ..."`), does not repeat its H1 in the body, wraps tips in `<Aside type="tip">`, uses `Origin Story` instead of `Why <Product>`, and documents how the product works today with zero `"coming soon"` or `TBD` placeholders.

## Information architecture & UI kit

- `src/sidebar.ts` preserves the 3-zone Platform layout, 1-line reorderable `PRODUCT_BLOCKS`, and the 5-slot product block grammar (`Overview` → `Quickstart` → 3 guides → `Concepts` starting with `Origin Story` and ending with `Known limitations` → `Reference`).
- Sidebar rows stay single-line (`<= 24` chars) and badge-free (`Preview` belongs on the page or card, never in nav).
- Any moved or consolidated URL adds both slashless and trailing-slash `301` rules to `public/_redirects` (`test/redirects.test.ts`).
- UI components compose exclusively from `@sibylline-labs/ui` tokens, typography classes (`.type-*`), and primitives—zero custom tokens, zero `rounded-full` pill buttons/badges, and zero dev-only visual review toolbars (`agentation`) committed.
- Do not hand-add a component that the Nimbus registry already provides, and do not add new MDX components while authoring copy.

## Accuracy & agent discovery

- Every CLI flag, exit code, JSON field, and TypeScript signature matches the public source (`bun run check:cli`). Never invent a flag or document an internal-only command.
- A generated API description matches the real routes and responses.
- `<AgentDirective />` stays in `BaseLayout.astro`, Markdown (`/index.md`) and `/llms.txt` routes keep building, and `src/lib/llms-content.ts` keeps `/llms-overview.txt` within its single-fetch `<= 32 KiB` budget with zero dead links.

## Site, CI & releases

- The site stays static assets with no server code (`cloudflare.config.ts`). What it owns and holds is declared in `pragma.ts` (`bun run lint:pragma`).
- Wrap angle-bracket and curly-brace placeholders in backticks so MDX does not parse them as JSX.
- A pull request from a fork never runs on a self-hosted runner (`test/ci-workflow.test.ts`).
- Release jobs publish with OIDC trusted publishing and hold no registry token.
- `bun scripts/ci.ts` passes cleanly (all 10 gates including `audit-docs`). State lives in the tracker and living docs, never in code, comments, or commit messages.
