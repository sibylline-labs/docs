---
name: mandate
description: Inspect, verify, and narrow passkey-signed agent authority with @sibylline-labs/mandate, guard Executor/MCP tools, and gate Crossmint Visa, Mastercard Agent Pay, and AgentCard /api/v2 spending with @sibylline-labs/mandate-payments. Use when adding passkey approval limits, HTTP PoP, or Mandate Pay spending guardrails to an agent.
metadata:
  kind: guide
---

# Mandate & Mandate Pay

`@sibylline-labs/mandate` (MIT, zero runtime dependencies) verifies hardware WebAuthn ES256 passkey-signed authority that can only be narrowed through the deterministic `narrows()` lattice. No account is required for Tier 1 offline proofs or `< 1 ms` Edge HTTP Request Proof-of-Possession (`X-Mandate-Proof` + `X-Mandate-Pop`).

## Packages (`sibylline-labs/mandate`, `v0.3.0`)

- `@sibylline-labs/mandate` — Core verifier, `CORE_MANDATE_REGISTRY`, `narrows()`, HTTP Request PoP, Tier 2 Authority/JWKS client, and CLI.
- `@sibylline-labs/mandate-executor` — `withMandateApprovals()` middleware for Executor apps (hosted app: `@sibylline-labs.executor.community/mandate`).
- `@sibylline-labs/mandate-mcp` — `createMcpMandateMiddleware()` for MCP `tools/call` and HTTP fetch proxies.
- `@sibylline-labs/mandate-payments` — Mandate Pay (`PAYMENT_MANDATE_REGISTRY`, `payments:spend`, `createPaymentMandateGate`, cumulative multi-agent spend caps, `Idempotency-Key`, root cascade revocation) for **Crossmint** (Visa Intelligent Commerce `vic`, Mastercard Agent Pay `agentpay`) and **AgentCard `/api/v2`** virtual cards.

```sh
bun add @sibylline-labs/mandate
# Optional middleware & payment rails:
bun add @sibylline-labs/mandate-executor @sibylline-labs/mandate-mcp @sibylline-labs/mandate-payments
```

## CLI verification & execution

```sh
# Render every signed scope in plain English
npx @sibylline-labs/mandate inspect proof.json

# Verify against the scope the action needs
npx @sibylline-labs/mandate verify proof.json --rp-id example.com --scope "mandate:work:admin?work_ref=github:acme/repo"

# Gate a command on a child proof (pins canonical argv_sha256)
npx @sibylline-labs/mandate exec --proof child.json --scope "mandate:exec:run" -- git status --short
```

## Rules

- Treat any failed verification (`widened`, `not_covered`, `cap_exceeded`, `revoked`, `invalid_signature`) as a hard refusal with zero upstream calls. Never retry with a wider scope.
- Tier 1 offline proofs cannot enforce cross-process use counts or pre-expiry instant revocation; use a Tier 2 Authority (or `createPaymentMandateGate` with `gate.revokeRoot()` for payment rails) when single-use spend or instant revocation is required.
- Try passkey signing and 1-byte tamper testing live in the zero-backend Playground: `https://docs.sibylline.group/mandate/playground/`.

Docs: `https://docs.sibylline.group/mandate/index.md` · Mandate Pay: `https://docs.sibylline.group/mandate/mandate-pay/index.md` · Source: `https://github.com/sibylline-labs/mandate`.
