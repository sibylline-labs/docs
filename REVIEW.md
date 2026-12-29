# Reviewing Sibylline Docs

Check a change against these. [AGENT.md](./AGENT.md) holds the full project guidance.

## Public surface

- No private tracker keys, private repositories, internal-only tools or legacy project names in authored docs, skills, API specs or built output (`bun run scrub`).
- A secret, token or credential never appears in a page, an example or a log.

## Accuracy

- Every CLI flag, exit code, JSON field and TypeScript signature matches the public source. Never invent a flag or document an internal-only command.
- A generated API description matches the real routes and responses.

## Site

- The site stays static assets with no server code (`cloudflare.config.ts`). What it owns and holds is declared in `pragma.ts` (`bun run lint:pragma`).
- Wrap angle-bracket and curly-brace placeholders in backticks so MDX does not parse them as JSX.
- `<AgentDirective />` stays in `BaseLayout.astro`, and the Markdown and `llms.txt` routes keep building.
- Do not hand-add a component that the Nimbus registry already provides.

## CI and releases

- A pull request from a fork never runs on a self-hosted runner.
- Release jobs publish with OIDC trusted publishing and hold no registry token.
- `bun scripts/ci.ts` passes. State lives in the tracker and living docs, never in code, comments or commit messages.
