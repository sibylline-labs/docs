# Sibylline Docs

The public documentation and RFC repository for Sibylline Labs, served at [`docs.sibylline.group`](https://docs.sibylline.group). Built with [Nimbus](https://github.com/cloudflare/nimbus-docs) (Astro) and deployed as static Cloudflare Workers Assets from `dist/`.

## What lives here

- **Product & CLI docs** (`src/content/docs/`): Olympus Platform, Eris CLI, Agent Bus, OpenCode Teleport, Pragma, Formal Gates, Socrates, Eris Yaks, Hera Framework (`/hera`), and Mandate (`/mandate` + live `/mandate/playground/`).
- **OpenAPI references** (`src/api/`): Socrates (`/api`) and Mandate (`/mandate-api`).
- **Open RFCs** (`src/content/docs/rfcs/`): Technical proposals and ecosystem integration RFCs are authored and discussed as Pull Requests directly in this repository.

## Quick start

```bash
bun install
bun run dev        # http://localhost:4321
```

## Validation

```bash
bun run scrub
bun run test
bun run typecheck
bun run build
bun run check:nimbus
```
