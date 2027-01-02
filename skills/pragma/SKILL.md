---
name: pragma
description: Use when authoring, modifying, or verifying @sibylline-labs/pragma 2.0 typed state-machine primitives (defineObject/@pragma:obj, defineEnvelope/@pragma:wire, @pragma:key, defineDoor, defineClient, verifier/defineTransition, Python @door/@client/@verifier), directory-level pragma.ts files (defineEstate, defineService, defineArchetype, defineZone, packs from @sibylline-labs/pragma/arch and /finance, // @pragma-allow), the agent verbs pragma inspect|add|scaffold, the browser entry @sibylline-labs/pragma/browser, resolving the six enforcement gates (G-Boundary, G-Mint, G-Trust, G-Contract, G-Posture, G-Coherence), checking cross-repo pins (--strict), or rendering architecture graphs and diffs with pragma lint/graph/check/diff.
metadata:
  kind: guide
---

# Pragma (`@sibylline-labs/pragma` `2.0.0-alpha15`)

Pragma 2.0 layers cascading `pragma.ts` directory rules over the `1.0.0-alpha1` graph schema. It derives a typed state-machine architecture graph directly from TypeScript and Python source by bounded pure-AST scanning: no `tsc`, no `mypy`, no user-code evaluation, no accounts and no network calls.

Full documentation: `https://docs.sibylline.group/pragma/index.md`, `https://docs.sibylline.group/pragma/reference/pragmas-syntax/index.md`, `https://docs.sibylline.group/pragma/concepts/boundaries-and-gates/index.md`, `https://docs.sibylline.group/pragma/guides/code-derived-architecture-graph/index.md`, and `https://docs.sibylline.group/pragma/reference/cli-and-errors/index.md`.

## Install

Pragma 2.0 prereleases are published under the `next` dist-tag (`latest` is still `0.8.0`):

```bash
bun add -d @sibylline-labs/pragma@next
```

## Flat 8-Scheme SRN Grammar

Every identifier is flat (no nested generics, no environment segments):

| Scheme | Format | Role |
|---|---|---|
| `svc` | `srn:svc:<service>` | Deployable process or Worker |
| `door` | `srn:door:<service>/<door>` | Inbound boundary (`public`, `webhook`, `binding`, `queue`, `cron`) |
| `res` | `srn:res:<provider>/<type>[/<id>]` | Infra or external resource (queue, cron, alarm, verifier, `public-web`) |
| `obj` | `srn:obj:<owner>/<name>[#<state>][@<ver>]` | Typed payload in a lifecycle state |
| `wire` | `srn:wire:<owner>/<name>[@<ver>]` | Wire envelope (optional `refusals[]`) |
| `secret` | `srn:secret:<owner>/<name>` | Credential or cryptographic root of trust |
| `flag` | `srn:flag:<owner>/<name>` | Runtime feature gate |
| `config` | `srn:config:<owner>/<name>` | Plain runtime configuration |

Two forward edge types only: `calls` (`{ via, in[], out[], envelope?, guards?, open?, pin?, trust_anchors }`) and `reads` (a place reading a `secret`, `flag` or `config`).

## Authoring Primitives

| Primitive | What it declares | Key rules |
|---|---|---|
| `defineObject` / `define_object` / `@pragma:obj`, `defineEnvelope` / `define_envelope` / `@pragma:wire` | Object states (`entry` or `minted` with an `owner`; `independent`, `terminal`, `order`, `alias`, `derived_from`) and wire envelopes (`refusals[]`), once at the type definition | Use `srn:wire:` for envelopes; never nest generics inside SRNs |
| `@pragma:key` | A `reads` edge from a TS `*Env` property or a Python `BaseSettings` `Field(alias=...)` field | `reads` edges decide whether an anchor is estate-held or external |
| `defineDoor` / `@door` (`doorRouter`, `queueDoor`, `define_door`, `door_router`, `queue_door`) | Every inbound boundary (`exposure`: `public`, `webhook`, `binding`, `queue`, `cron`; `via`: `https`, `binding`, `queue:pull`, `ws`, `cron`) | Omit `exposure` / `via` when `cloudflare.config.ts` or `wrangler.*` derives them; Python unwraps `Annotated[T, Depends(...)]` and needs an explicit `->` return |
| `defineClient` / `@client` (`bffClient`, `rpcBoundary`, `queueClient`, `define_client`, `bff_client`, `rpc_boundary`, `queue_client`) | Every outbound `calls` boundary (sync RPC/HTTP and queue sends) | Omit `via` when infra config derives `binding` / `queue:push`; typed methods derive `in`, `out` and `envelope`; clients sharing `(from, to)` merge onto one edge |

Use `verifier` / `defineTransition` (or a door's `mints` + `anchor`) with a trust-anchor leaf `{ srn, probe?, observed?, env?, observed_at?, ttl_seconds?, stale?, deploy_sha? }` or an `allOf` / `anyOf` formula to mint `minted` states. Every external `srn:res:` anchor needs a non-empty `probe` in one of four forms: `deploy:<substrate>/<resource>`, `infra:<check>`, `https://<url>` (loopback `http://127.0.0.1`, `localhost` or `[::1]` for dev/test), or `eth_call:<chain>:<addr>:<calldata>[:<expectedPrefix>]`. A door or client that is reachable without a minted state on purpose declares `open: { because: "<reason>" }`.

## Six Static Enforcement Gates

| Gate | Enforces | Blocking slugs |
|---|---|---|
| `G-Boundary` | No raw `.fetch` / `.send` bypasses; boundary types resolve to `@pragma:obj` / `@pragma:wire`; infra alignment; no account-subdomain or Version URL backdoor | `boundary-raw-transport`, `boundary-type-missing`, `obj-type-unresolvable`, `via-config-mismatch`, `ingress-backdoor-url`, `srn-kind-invalid` |
| `G-Mint` | Only the owning service mints a `minted` state; non-null anchor; external `srn:res:` anchors declare `probe` | `mint-owner-violation`, `mint-unanchored`, `anchor-unprobed`, `anchor-probe-invalid` |
| `G-Trust` | No unanchored external path to a non-open target or `public-web`; no `observed: false` anchor (a warning on a client or door anchor, as is a stale one); no self-forgeable formula on an `independent` state | `trust-unanchored-path`, `trust-anchor-unobserved`, `trust-anchor-stale`, `trust-self-forgeable` |
| `G-Contract` | Caller `in` / `out` / `@ver` / `envelope` match the door (sync and queue); cross-repo pins verified | `contract-target-missing`, `contract-in-mismatch`, `contract-out-mismatch`, `contract-version-mismatch`, `contract-envelope-mismatch`, `contract-pin-unmeasured` (`--strict`) |
| `G-Posture` | Base to head: no lost anchors, no `minted` to `entry` or partial-order widening, no removed guards, no new unanchored paths, no unjustified `open` | `posture-trust-lost`, `posture-state-widened`, `posture-guard-removed`, `posture-new-unanchored-path`, `posture-open-unjustified` (`posture-exposure-widened` is an advisory warning) |
| `G-Coherence` | No orphaned non-terminal minted states; every `derived_from` parameter read via `@pragma:key`; anchor environments match | `obj-state-orphaned`, `derived-param-missing`, `env-anchor-mismatch` |

## Directory Rules (`pragma.ts`)

A `pragma.ts` declares a service (`defineService`), the archetype it must obey (`defineArchetype`), or limits on a subtree (`defineZone`). Rules cascade from the root to the service to every enclosing zone.

- Write literals and declared symbols only. A spread, variable, or unknown field fails as `pragma-ts-unreadable`.
- Fix a finding by moving the code to the service that may do it. Use `// @pragma-allow <slug>: <reason>` (`# @pragma-allow ...` in `.py` files) on the line or in a contiguous stack of `@pragma-allow` lines immediately above it (no blank line or non-allow gap) only for a real exception, and only where the archetype allows overrides; for duplicate slugs, the nearest matching comment wins and any higher duplicate warns as `pragma-allow-unused`.
- `ArchPropertyPack` (`@sibylline-labs/pragma/arch`) and `FinancePropertyPack` (`@sibylline-labs/pragma/finance`) are listed in `defineEstate({ packs })`; those two ship with the package, and the linter loads no other pack from `node_modules`. `verifyVirtualRepo` (`@sibylline-labs/pragma/browser`, see below) runs the same check on a `path -> source` map with no Node API.
- Never add a `pragma.yaml`, `eris.yaml`, or `pragma.boundaries.yaml`; they fail as `yaml-manifest-deprecated`.

## Verify Before Opening a PR

```bash
pragma lint .                                # five single-snapshot gates (add --json, --strict for pins)
pragma lint . --observations pragma.observations.json  # external anchor evidence
pragma check --base origin/main              # G-Posture against a base ref (or <base.json> <dir>)
pragma graph . --format json                 # or --format mermaid | --format html --out architecture.html
pragma diff --base origin/main --format md   # or --format text | json | mermaid | html
pragma inspect <service|door|object>         # <= 10-line slice of one declaration (2.0.0-alpha2+)
pragma add door|client <service> --key <k> ...   # verified before kept; refusal rolls back with a 1-line redirect
pragma scaffold service <name> --archetype DomainWorker|IngestWorker
```

Prefer `add` and `scaffold` over hand-editing when changing a service's `pragma.ts` doors or clients (available in `@sibylline-labs/pragma@2.0.0-alpha2`+ and `@sibylline-labs/pragma/io`): they refuse bad placement before it reaches disk. Hand-editing `pragma.ts` stays valid. In `@sibylline-labs/pragma@2.0.0-alpha6`+, `pragma graph`, `lint`, `check` and `diff` project `defineService` doors and clients from `pragma.ts` into the graph with `provenance: "declared"` (keep `defineObject`, `defineTransition`, `verifier` and door `mints` in source). Override comments use `// @pragma-allow <slug>: <reason>` in TS/JS and `# @pragma-allow <slug>: <reason>` in Python (`2.0.0-alpha8`+).

`pragma-v1` and `pragma v1 <cmd>` are aliases. Exit codes: `0` pass, `1` blocking findings or refused authoring command (`inspect` not found, `add`/`scaffold` rolled back), `2` usage or runtime error (`wrangler-invalid`, `verbose-fetch-set`). Estates using archetypes with `ast.astGrepRules` (`EdgeGateway`, `OrgPlane`, `DomainWorker`) need `ast-grep` on `PATH`, including in `sibylline-labs/pragma@v2.0.0-alpha15` (the Action does not install it; missing binary fails closed with `ast-grep-failed`). In GitHub Actions use `sibylline-labs/pragma@v2.0.0-alpha15` with `base-ref` and `fetch-depth: 0` on checkout.

In a `Hera.createWorker` service, `arch-client-binding-mismatch` means a `clients` factory binds a different target from the one `defineService({ clients })` declares for that key.

Shipped archetypes enforce `graph.ingress` (`binding-only` on `OrgPlane`, `DomainWorker`, `FinancialWorker`, `PciVaultWorker`; `custom-domain-only` on `EdgeGateway`, `Bff`; `custom-domain-if-public` on `IngestWorker`) directly on Worker configs: all three require `workers_dev: false` and `preview_urls: false` (`workersDev` / `previewUrls` in `cloudflare.config.ts`) in every scope, and an open or omitted flag emits the non-waivable `arch-ingress-backdoor-open`. Route or custom-domain presence breaks emit `arch-ingress-forbidden`, which never waives open or omitted flags. `binding-only` and `custom-domain-only` ignore doors; `custom-domain-if-public` enforces `custom-domain-only` when the service declares a `public` or `webhook` door and `binding-only` otherwise (pull, cron, queue, binding, omitted exposure, or no doors). `pragma scaffold service <name> --archetype IngestWorker` writes a placeholder `domains: ["<name>.example.com"]` alongside both flags set `false`.

## Browser Entry (`@sibylline-labs/pragma/browser`)

For in-memory checks with no Node, Bun or network APIs (`@sibylline-labs/pragma@2.0.0-alpha7`+):

- `verifyVirtualRepo(files, opts)` checks `pragma.ts` rules plus five shipped rules (`IN_MEMORY_AST_GREP_RULES`: `sec-empty-secret-compare`, `sec-raw-sql-interpolation`, `sec-no-wildcard-cors`, `sec-no-unvalidated-origin-reflect`, `finance-no-custody-cast`). The built-in matchers read tokens rather than a syntax tree (they agree with `ast-grep` on every case in `rule-tests/`, over the same `src/**/*.ts` files, plus `.tsx` with `-tsx` IDs for the CORS rules, excluding tests and builds; unusual code outside those cases can differ). Other `ast-grep` rules are left to a host that runs `ast-grep`; `// ast-grep-ignore` has no effect (use `// @pragma-allow arch-ast-rule-violation: <reason>`); `{ astGrepHits }` overrides built-in matching.
- `verifyVirtualWorkflows(files)` checks `.github/workflows/*.{yml,yaml}` and returns `WorkflowFinding` entries for `ci-unreviewed-tag-deploy`, `ci-unprotected-secret-workflow` and `ci-workflow-unparseable`. `pragma lint` does not run these checks; enforce them in CI with the `security-surface@1` pack of `sibylline-labs/gates-action`.
