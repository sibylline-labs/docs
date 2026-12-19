---
name: pragma
description: Maintain inline AST pragmas (@pragma:calls, @pragma:key, @pragma:uses, @pragma:emits, @pragma:consumes, @pragma:queue, @pragma:entry, @pragma:acts), static descriptors (defineEventProducer, defineEventConsumer, defineEntrypoint), pragma.yaml manifests, and declarative boundary policies (pragma.boundaries.yaml) in TypeScript and Python repositories using @sibylline-labs/pragma (GraphIngest 0.8.0). Use whenever adding or modifying service calls, environment/config keys, feature-flag reads, CDC events, Cloudflare queues, typed event consumers, external doors (G-Auth and G-Posture), or governed object exceptions, or when running pragma lint/check/graph/diff.
metadata:
  kind: guide
---

# Govern Code Architecture with Pragma (`@sibylline-labs/pragma`)

Pragma keeps service architecture, secret ownership, queue bindings, event flows, external doors, and bounded-context policies verified directly from TypeScript (`.ts`, `.tsx`) and Python (`.py`) AST declarations (`GraphIngest` 0.8.0) with zero accounts and zero network calls for local checks.

Full documentation: `https://docs.sibylline.group/pragma/index.md`, `https://docs.sibylline.group/pragma/pragmas/index.md`, `https://docs.sibylline.group/pragma/boundaries/index.md`, and `https://docs.sibylline.group/pragma/cli-and-errors/index.md`.

## Prerequisites

Verify `ast-grep` is on `PATH` and run via `bunx @sibylline-labs/pragma` (or repo-local `bunx pragma`). Pragma fails closed (`scanner-missing`) if `ast-grep` is missing so declarations are never silently skipped.

## 1. Annotate at the site of change

Place pragmas in TypeScript `/** ... */` JSDoc blocks directly above the declaration, or in Python function docstrings / contiguous `#` comment runs above `BaseSettings` `Field(alias=...)` bindings. Never use `//` line comments in TypeScript (`*-line-comment`), and never duplicate inline pragmas in `pragma.yaml` `seams:` (`seam-declared-twice`, `uses-declared-twice`).

### Service call (`@pragma:calls`)

```ts
/**
 * @pragma:calls
 *   calls: srn:service:billing
 *   via: https
 *   gated_by: srn:flag:gateway/checkout_v2
 *   contract: srn:contract:billing/charge
 */
export function routeCheckout() {}
```

Fields: `calls` (required SRN), `via`, `gated_by` (SRN or list; absent `!= []`), `contract` (SRN), `carries` (`<object>@<form>`), `events` (message kinds this hop relays).

### Config key or secret (`@pragma:key`)

```python
class BillingSettings(BaseSettings):
    # @pragma:key
    #   type: secret
    #   owner: finance
    #   srn: srn:resource:stripe/service/stripe
    #   category: saas
    #   trust_boundary: api_key
    stripe_secret: str = Field(alias="STRIPE_SECRET_KEY")
```

- Required: `type` (`secret | plain | tf`), `owner`. Optional: `required`, `srn`, `category`, `trust_boundary`, `consumed_by` (`secret` keys only; omit on `plain`/`tf`), `created_at` (`YYYY-MM-DD`).
- Every TypeScript `*Env` property and Python `BaseSettings` `Field(alias=...)` must be declared (`key-undeclared`). Do not add entries to `ungoverned:` without explicit user consent.
- Secret keys never inherit across services automatically: every consumer in `consumed_by:` must own or `discover.reads` the declaring file (`key-grant-unread`).

### Governed surface consumption (`@pragma:uses`)

```ts
/**
 * @pragma:uses
 *   uses:
 *     - srn:flag:gateway/checkout_v2
 */
export function evaluateCheckout() {}
```

### CDC events and queue sends (`@pragma:emits`)

- **CDC event** (omit `queue:`): `emits:` lists `{domain}.{entity}.{action}` (requires one manifest with `discover.events`) or `srn:contract:<owner>/event/<name>`.
- **Queue send** (include `queue:`): `queue:` names the queue (or `srn:resource:cloudflare/queue/<name>`) and `emits:` lists `{a}.{b}[.{c}][@<major>]`. Never include `via:` (`emits-block-malformed`).

### Queue handlers (`@pragma:queue`)

```ts
/**
 * @pragma:queue
 *   queue: billing-jobs
 *   role: consumer
 *   dead_letter_queue: billing-dlq
 */
export async function handleBillingQueue(batch: MessageBatch) {}
```

`messages:` names the kinds the handler moves; it is required on a queue an event catalogue governs (`queue-messages-missing`).

Keep `@pragma:emits` / `@pragma:queue` symmetric with `wrangler.{json,jsonc,toml}` producer, consumer, and `dead_letter_queue` bindings.

### Typed event consumers (`@pragma:consumes`)

```ts
/**
 * @pragma:consumes
 *   from: srn:service:bus
 *   consumes: [order.placed]
 *   role: handle
 */
export function onOrderEvent() {}
```

Fields: exactly one of `queue` or `from`; `consumes` (required); `subjects`, `dead_letter_queue`, `role` (`handle`, `archive`, `relay`). Alias: `eris:consumes`.

### Event catalogues and descriptors

- `discover.kinds` names each transport's catalogue (`queue:` or `bus:` plus `catalogue: path.ts#Symbol`; a scalar `kinds:` governs every queue). Every sent or consumed kind must be listed (`event-uncatalogued`).
- `defineEventProducer({ queue | to, emits })` and `defineEventConsumer({ queue | from, consumes, ... })` with string literals only derive the same edges. Do not also write the pragma (`emits-derived-redundant`, `consumes-derived-redundant`).
- Boundary rows may allowlist `events: { emits, consumes }`; an unlisted flow fails with `event-edge`.

### External doors (`@pragma:entry` and `defineEntrypoint`)

Declare each external door into a service (`srn:entrypoint:<service>/<door>`), splitting doors only when exposure, auth, principals, or target differ:

```ts
/**
 * @pragma:entry
 *   door: app
 *   exposure: public
 *   auth:
 *     - kind: session-cookie
 *   principals: [user, admin]
 *   impact_floor: U1
 */
export const Route = createFileRoute("/_app")({ component: AppShell });
```

Or use a static descriptor with literals only (exported from `@sibylline-labs/pragma` and zero-I/O `@sibylline-labs/pragma/static`):

```ts
import { defineEntrypoint } from "@sibylline-labs/pragma/static";

export const webhookGithub = defineEntrypoint({
  door: "webhook-github",
  exposure: "webhook",
  auth: [{ kind: "delegated", verified_by: "ingest-github" }],
  principals: ["vendor"],
});
```

- Fields: `door` (required), `exposure` (`public | webhook | binding`; omit on Workers whose `wrangler.{json,jsonc,toml}` derives it — restating is `entry-derived-redundant`), `auth` (required non-empty list of `{ kind, gate?, verified_by?, because? }`, `kind` in `bearer | session-cookie | webhook-hmac | oauth-callback | delegated | none`), `principals` (required: `anonymous | user | admin | service | vendor | operator`), optional `impact_floor` (`U0`–`U3`), `calls`.
- **Absent `auth` is never `none`** (`entry-auth-missing`). `kind: none` requires a non-empty `because:` and `anonymous` in `principals` (`entry-auth-none-unjustified`). `kind: delegated` requires `verified_by:` naming a service with a concrete-auth door (`entry-delegated-unverified`).
- **G-Auth (`pragma lint`)** fails an internet-reachable Worker with no door (`entry-undeclared`) and any `entry-*` error. **G-Posture (`pragma check --base`)** compares base to head and fails `auth-weakened`, `principal-widened`, and `delegated-dangling` (`exposure-widened` is reported as a notice in `pragma diff` and PR comments without failing `pragma check`).

### Governed-object exceptions (`@pragma:acts`)

Anchor objects under `discover.objects` in `pragma.yaml` (`fail_floor: closed` is default). Never author `fail: closed` (`acts-restates-derived`) or derived keys (`act`, `to`, `from`, `admits`, `enforces`, `raises`, `invariant`). Use `@pragma:acts` only for `fail: open` with a non-empty `because:`, or for `implements:` / `form:`:

```ts
/**
 * @pragma:acts
 *   object: Order
 *   fail: open
 *   because: legacy fallback during dual-write rollout
 */
export function approveOrder() {}
```

## 2. Verify before committing or opening a PR

Run both checks in the repository root and fix every reported diagnostic slug before finishing:

```sh
bunx pragma lint
bunx pragma check --base origin/main
```

Optional local graph, pre-code target delta, and `linear:extension` v1 risk-score commands (`pragma diff` renders `emits` thick, `consumes` dotted, and appends event counts in text diffs):

```sh
bunx pragma graph --format mermaid --direction LR
bunx pragma graph --graph .pragma-head.json --format html --out architecture.html
bunx pragma check --delta design/target.delta.json
bunx pragma check --base origin/main --format linear-extension
bunx pragma diff design/target.delta.json --rendered .pragma-head.json
bunx pragma diff left.json right.json --format linear-extension
```

Only run `pragma push` when the user explicitly requests pushing a snapshot to a configured registry URL (`--url`, `PRAGMA_URL`, or `registry.url` in `pragma.yaml`).
