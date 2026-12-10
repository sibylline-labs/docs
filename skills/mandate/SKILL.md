---
name: mandate
description: Inspect, verify and narrow passkey-signed agent authority with @sibylline-labs/mandate. Use when adding approval limits to an agent, checking a mandate proof, or attenuating authority for a sub-agent.
metadata:
  kind: guide
---

# Mandate

`@sibylline-labs/mandate` verifies passkey-signed authority that can only be narrowed. No account is needed for offline proofs.

```sh
bun add @sibylline-labs/mandate
```

```sh
# Render every signed scope in plain English
npx @sibylline-labs/mandate inspect proof.json

# Verify against the scope the action needs
npx @sibylline-labs/mandate verify proof.json --rp-id example.com --scope "mandate:work:admin?work_ref=github:acme/repo"

# Gate a command on a child proof
npx @sibylline-labs/mandate exec --proof child.json --scope "mandate:exec:run" -- git status --short
```

Rules:

- Treat a failed verification as a refusal. Do not retry with a wider scope.
- Offline proofs cannot enforce use counts or instant revocation. Use a Tier 2 authority for single-use spend.

Docs: `https://docs.sibylline.group/mandate/index.md`. Source: `https://github.com/sibylline-labs/mandate`.
