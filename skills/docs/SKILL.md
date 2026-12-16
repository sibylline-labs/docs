---
name: docs
description: Read Sibylline documentation as plain Markdown through llms.txt indexes and per-page mirrors across all product lines. Use when answering a question about Sibylline products, commands, APIs, or errors.
metadata:
  kind: guide
---

# Sibylline docs

- Site index: `https://docs.sibylline.group/llms.txt`
- Everything in one file: `https://docs.sibylline.group/llms-full.txt`
- Per-section indexes (`https://docs.sibylline.group/<section>/llms.txt`):
  - Platform & front door: `platform`, `mcp`, `eris`
  - Event bus, cloud & sessions: `bus`, `teleport`, `demeter`
  - Authority, gates & architecture: `mandate`, `gates`, `pragma`
  - Memory, loops, friction & culture: `socrates`, `yaks`, `plutus`, `horsemen`, `lore`
  - SDK & API references: `hera`, `api`, `mandate-api`
- Open RFCs (single page): `https://docs.sibylline.group/rfcs/index.md`
- One page: append `/index.md` to its route, for example `https://docs.sibylline.group/eris/errors/index.md` or `https://docs.sibylline.group/mandate/mandate-pay/index.md`

Read the section index first, then only the pages you need. Take commands, flags, and schemas from the page, not from memory.
