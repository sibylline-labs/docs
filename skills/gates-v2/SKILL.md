---
name: gates-v2
description: Run zero-SaaS Composable Gates v2 check packs (launch-readiness@1), gates.yaml policies (gates-policy@2), custom check-pack@1 bundles, offline Mandate waivers, and hybrid hosted receipt checks in a repository or GitHub Actions with sibylline-labs/gates-action@v2. Use when adding launch-readiness, public CLI parity, leak detection, or declarative policy checks to pull requests.
metadata:
  kind: guide
---

# Composable Gates v2 (`sibylline-labs/gates-action@v2`)

Zero-SaaS check packs (`check-pack@1`), declarative policies (`gates-policy@2`), and deterministic content-addressed attestations (`gate-attestation@2`) run directly on your machine or GitHub runner (Node `>= 20` or Bun) with **no account, no API token, and no runtime install**.

Full documentation: `https://docs.sibylline.group/gates/index.md` and `https://docs.sibylline.group/gates/github-action/index.md`.

## 1. Drop-in GitHub Action (`launch-readiness@1`)

Enforce the built-in **`launch-readiness@1`** pack on every pull request:

```yaml
name: gates
on:
  pull_request:
permissions:
  contents: read
jobs:
  gates:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@11d5960a326750d5838078e36cf88b85af677262 # v4.4.0
        with:
          fetch-depth: 0
      - uses: sibylline-labs/gates-action@v2
        with:
          pack: launch-readiness@1
```

Built-in `launch-readiness@1` checks:
- `launch-readiness/public-cli-parity` — validates fenced shell CLI invocations in `README.md` and `docs/**/*.md` against the built binary's `--help` tree.
- `launch-readiness/clean-room-install` — packs `npm pack`, checks archive `bin` entries, installs cleanly with `--ignore-scripts` in a stripped env, and runs smoke commands.
- `launch-readiness/zero-internal-leak` — fails closed on forbidden tracker keys, internal domains, private paths, and secret literals across tracked files, paths, and recent commit messages.
- `launch-readiness/zero-flag-onboarding` — optional HTTP 200 smoke probe verifying unflagged onboarding (`onboarding-url:` / `--onboarding-url`).

## 2. Declarative Policy (`gates.yaml` / `gates-policy@2`)

Replace `pack:` with `policy: gates.yaml` to combine `launch-readiness@1`, local `check-pack@1` files, offline Mandate scopes (`mandate:<scope>`), and stored gate receipts (`receipt:<gate>`):

```yaml
schema: gates-policy@2
packs:
  - launch-readiness@1
  - .github/gates/repo-pack.yaml
rules:
  - id: release-readiness
    when:
      paths: ["src/**", "bin/**", "README.md", "package.json"]
    require:
      - launch-readiness@1
      - repo-pack@1
  - id: tier-1-auth
    when:
      paths: ["src/auth/**"]
    require:
      - receipt: linear-review
        allow_skipped: false
      - receipt: door-signoff
        require_human_grant: true
        allow_skipped: false
```

- `when:` supports `paths`, `labels`, `surface`, `branches`, and `always` (AND across keys, OR within arrays, `!negation` globs supported).
- **Custom `check-pack@1` kinds:** `shell`, `ast-grep`, `http-probe`, `mandate-verify`, and `receipt-verify`.
- **Hybrid hosted receipts:** pass `token: ${{ secrets.GATES_TOKEN }}` (`gates:read`) alongside `policy: gates.yaml` (or set `receipts.store_url` + `token_env`) to verify Linear `gate-receipt@v2/v3` records (such as `receipt:linear-review` or `receipt:docs-and-skills`) in CI; for zero-SaaS offline receipts, pass `receipts: .gates/receipts.json`.
- **Cryptographic waivers:** supply `waiver-proof:` / `--waiver-proof` with a verified Mandate proof covering `mandate:gate:skip?gate=<check_id>` or `mandate:gate:waive_evidence?requirement=<check_id>`.

## 3. Standalone CLI & `linear:extension` PR Comments

```sh
# Run launch-readiness@1 or a gates.yaml policy locally
gates eval --pack launch-readiness@1
gates eval --policy gates.yaml --format json --out .gates/attestations.json

# Verify deterministic evidence_sha / attestation_sha / bundle_sha offline
gates verify-attestation .gates/attestations.json

# List built-in packs and checks
gates packs

# Emit Markdown + linear:extension v1 (riskScore + onBehalfOf) PR comment (gates-action main)
gates eval --pack launch-readiness@1 --format pr-comment --agent opencode --model gemini-4-neon
```

## Guardrails

- A failed check is a finding to fix, never a check to silence or delete.
- Keep `fetch-depth: 0` on `actions/checkout` so merge-base path rules and commit-message leak checks evaluate accurately.
- Never put raw bearer tokens in `gates.yaml` (`token_env` names an environment variable only).

Source: `https://github.com/sibylline-labs/gates-action`.
