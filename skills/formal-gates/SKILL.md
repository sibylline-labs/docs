---
name: formal-gates
description: Inspect org doctrine policies (including docs-and-skills close-out stages and policy.review), record SHA-bound gate receipts on Linear issues, run idempotent eris gate linear-review checks, verify gate checks before closing work, and manage tier-1 surface locks using eris doctrine, eris gate, and eris surface.
metadata:
  kind: guide
---

# Govern changes with Formal Gates (`eris doctrine`, `eris gate`, `eris surface`)

Formal Gates enforces pre-code verification, unwaivable `U2`/`U3` user-impact floors, `docs-and-skills` close-out hygiene, commit-pinned `gate-receipt@v2/v3` records on Linear issues, idempotent `linear-review` external unlock gates, and tier-1 surface protections in GitHub CI (`sibylline-labs/gates-action@v2`).

Full documentation: `https://docs.sibylline.group/gates/index.md`, `https://docs.sibylline.group/gates/doctrine/index.md`, `https://docs.sibylline.group/gates/receipts-and-surfaces/index.md`, and `https://docs.sibylline.group/gates/github-action/index.md`.

## Prerequisites

Ensure `@sibylline-labs/eris` is installed and authenticated (`eris login`, which pulls `~/.eris/doctrine/<orgId>/` automatically). Inspect exact flags for any verb at any time via `eris <group> <verb> --help`.

## 1. Inspect the active doctrine & effective gates

Before planning or implementing a change, verify the pulled policy tree and check which work gates, close-out stages (`docs-and-skills`, `lift-to-sdk`, `improvement-loop`), and evidence floors apply:

```sh
# Verify local pulled bundle and list postures (* marks active)
eris doctrine check --cite

# Print effective gate map, close stages, @user-impact floor, @lift, @remediate, and @ask rows
eris doctrine gates --explain

# Refresh from hosted org policy if stale (WARN on staleness or 409 under hard mode)
eris doctrine pull
```

- Built-in profiles: `spine` (`premise-gate`, `plan-review`, `final-gates`) and `deep` (`premise-gate`, `define-future`, `sdk-check`, `state-machine-gate`, `plan-review`, `final-gates`).
- Scoped doctrines & org floors: `~/.eris/doctrine/<orgId>/` also stores optional `overrides.yaml` (`srn:<prefix>:<locator>`, `linear:project:<uuid>`, `linear:team:<uuid>`, `repo:<owner/name>` — lowest override wins, `complete` or `layer` mode) and `mandated.yaml` (org-mandated floor clamped monotonically on top of the platform floor). When either applies, `eris` resolves via `GET /v1/gates/policy/resolve` using `--issue`, else `ERIS_ISSUE`, else the checkout's `origin` repo, and fails closed with `doctrine-scope-unresolved` rather than falling back to the org default.
- `policy.close.docs-and-skills` (`on | file-only | off`) prevents shipped CLI/contract/skill changes from drifting from docs and `SKILL.md` files (fast-passing diffs touching no doc/skill surface). Work profiles may also run it before `final-gates` to fix in-repo docs/skills pre-merge, while scoping separate public-docs targets to platform repositories only.
- The `U2`/`U3` floor cannot be lowered: `U2` owes `revert-path`, `zero-downtime`, `e2e`; `U3` adds `rollback-rehearsal` and is capped at rung `R1`; `final-gates` and `user-impact` can never be `off`.
- Widening `eris doctrine push` or `eris doctrine settings set` on a Mandate org automatically opens a one-use passkey request, prints the sign URL on `stderr` (opening a browser on a local TTY unless `--no-open`), waits for approval, and resends once (exit `124` / `mandate-request-timeout` on expiry). Pass `--no-wait` to fall back to a 5-minute manual handle from `https://dash.sibylline.group/gates/approve` passed as `ERIS_GATES_APPROVAL=<handle>`.

## 2. Record or skip gate receipts (`eris gate record` / `skip`)

Inside a git checkout, `--artifact` must be **committed at `HEAD` and pushed to `origin`** before recording (`gate-artifact-uncommitted` otherwise); files under `<git-dir>/eris/` record as file artifacts with a stored copy:

```sh
# Record a passing or amended gate receipt (stdout prints the comment id)
eris gate record premise-gate \
  --issue ABC-123 \
  --verdict PASS \
  --artifact docs/plan.md \
  --impact U1 \
  --evidence "Verified schema and endpoint contract against source" \
  [--log path.log] [--test-run test.txt] [--e2e e2e.txt] [--review-report report.json] [--screenshot shot.png] [--mandate <handle>]
```

- Inline text evidence (`--log`, `--test-run`, `--e2e`, `--review-report`) is capped at `16 KiB`; media (`--screenshot`, `--video`) at `25 MiB`; stored PASS/AMENDED artifact copy at `48 KiB` gzipped.
- `eris gate record` **posts a `Gate receipt` comment on `<KEY>`** (an external write to Linear whose body renders the receipt, including the artifact path — a local filesystem path for non-git artifacts). No flag skips the comment. When the repository's `AGENTS.md` or `CLAUDE.md` requires confirmation before Linear writes, get confirmation before recording, or hand the receipt to the human instead.
- Pass `--mandate <handle>` (or set `ERIS_MANDATE`) to stamp `gate-receipt@v3`.
- Lowering a previously recorded `U2` or `U3` impact class requires a human `--authorized` grant (`'<name> asked: <request>'`).
- To skip a non-floor gate, use `eris gate skip` with `--reason` (`>= 12` chars) and either `--mandate <handle>` or `--authorized` (`'<name> asked: <request>'`, `doctrine:<posture>`, or `repo:no-eris-yaml` for `define-future`):

```sh
eris gate skip research \
  --issue ABC-123 \
  --reason "All libraries are already pinned in the lockfile" \
  --authorized "doctrine:business-as-usual" \
  --artifact docs/plan.md
```

## 3. External review unlock gate (`eris gate linear-review`)

When `.claude/surfaces.yml` (`one_way_unlock.merge`) or Doctrine (`signoff.raise` / `policy.review`) requires `linear-review` (or `linear-review:clean`), `eris gate check --unlock merge --pr <N>` emits `@dispatch\tlinear-review` **only on one-way doors** (`$0` spent on two-way PRs). Run the idempotent CLI verb (posts `@linear review` at most once per PR head SHA and records a head-bound receipt):

```sh
# Request (at most once per headSha), wait, parse linear:sourceMetadata fail-closed, and record receipt
eris gate linear-review --issue ABC-123 --pr 42

# Wait for a review requested via another path without posting @linear review
eris gate linear-review --issue ABC-123 --pr 42 --no-request

# Dry-run or single non-blocking read
eris gate linear-review --issue ABC-123 --pr 42 --dry-run
eris gate linear-review --issue ABC-123 --pr 42 --no-wait
```

- Records `PASS` on `0` open findings and `BLOCKING` otherwise, bound via `pr: <N> @ <headSha>`.
- Fails closed (exit `3`) on `gate-linear-review-stopped`, `gate-linear-review-credits`, `gate-linear-review-unknown`, `gate-linear-review-pending`, `gate-linear-review-timeout`, and `gate-linear-review-head-moved`.

## 4. Verify gates before closing (`eris gate check`)

Pass `--expect <comment-id>` right after `record` so `check` polls past short store read lag (~30s):

```sh
eris gate check --issue ABC-123 --profile spine --expect <comment-id>

# Terminal check with PR-scoped blocking asks
eris gate check --issue ABC-123 --gates premise-gate,plan-review,final-gates --pr 42

# Check whether a tier-1 one-way merge is unlocked (or see @dispatch rows)
eris gate check --issue ABC-123 --unlock merge --pr 42
```

- Exit `0` when all gates, `@floor`, `@door`, and `@asks` rows pass; exit `3` on failure, `drift`, open blocking asks (`@asks\topen`), or an `R0` door lacking human `door-signoff`.
- Consume recorded receipts in GitHub Actions via `sibylline-labs/gates-action@v2` (`policy: gates.yaml` with `receipt:<gate>` + `token: ${{ secrets.GATES_TOKEN }}`, or v1 `token:`-only mode running `eris gate ci`).

## 5. Tier-1 surfaces, repo scaffold & kill-switch (`eris surface`, `eris gates init`)

```sh
# Scaffold eris.yaml, .claude/surfaces.yml, and .github/workflows/gates.yml (skip Workbench prompt with --no-workbench)
eris gates init --dry-run

# Summarize unlocked one-way actions and lock state across .claude/surfaces.yml
eris surface digest --since 24h

# Lock or unlock a surface immediately (human --authorized grant required)
eris surface lock auth --reason "Investigating regression" --authorized "Alice asked: freeze auth unlocks"
eris surface unlock auth --reason "Verified fix" --authorized "Alice asked: resume auth unlocks"
```

For error slugs (`doctrine-*`, `gate-*`, `gate-linear-review-*`, `surface-lock-*`), consult `https://docs.sibylline.group/eris/errors/index.md`.
