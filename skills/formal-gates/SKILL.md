---
name: formal-gates
description: Inspect org doctrine policies, record SHA-bound gate receipts on Linear issues, verify gate checks before closing work, and manage tier-1 surface locks using eris doctrine, eris gate, and eris surface.
---

# Govern changes with Formal Gates (`eris doctrine`, `eris gate`, `eris surface`)

Formal Gates enforces pre-code verification, unwaivable `U2`/`U3` user-impact floors, commit-pinned `gate-receipt@v2` records on Linear issues, and tier-1 surface protections in GitHub CI.

Full documentation: `https://docs.sibylline.group/gates/index.md`, `https://docs.sibylline.group/gates/doctrine/index.md`, and `https://docs.sibylline.group/gates/receipts-and-surfaces/index.md`.

## Prerequisites

Ensure `@sibylline-labs/eris` is installed and authenticated (`eris login`, which pulls `~/.eris/doctrine/<orgId>/` automatically). Inspect exact flags for any verb at any time via `eris <group> <verb> --help`.

## 1. Inspect the active doctrine & effective gates

Before planning or implementing a change, verify the pulled policy tree and check which gates and evidence floors apply:

```sh
# Verify local pulled bundle and list postures (* marks active)
eris doctrine check --cite

# Print effective gate map, @user-impact floor, @lift, @remediate, and @ask rows
eris doctrine gates --explain

# Refresh from hosted org policy if stale (WARN on staleness or 409 under hard mode)
eris doctrine pull
```

- Built-in profiles: `spine` (`premise-gate`, `plan-review`, `final-gates`) and `deep` (`premise-gate`, `define-future`, `sdk-check`, `state-machine-gate`, `plan-review`, `final-gates`).
- The `U2`/`U3` floor cannot be lowered: `U2` owes `revert-path`, `zero-downtime`, `e2e`; `U3` adds `rollback-rehearsal` and is capped at rung `R1`; `final-gates` and `user-impact` can never be `off`.
- Widening `eris doctrine push` or `eris doctrine settings set` on a Mandate org requires a 5-minute passkey handle from `https://dash.sibylline.group/gates/approve` passed as `ERIS_GATES_APPROVAL=<handle>`.

## 2. Record or skip gate receipts (`eris gate record` / `skip`)

Inside a git checkout, `--artifact` must be **committed at `HEAD` and pushed to `origin`** before recording (`gate-artifact-uncommitted` otherwise):

```sh
# Record a passing or amended gate receipt (stdout prints the comment id)
eris gate record premise-gate \
  --issue ABC-123 \
  --verdict PASS \
  --artifact docs/plan.md \
  --impact U1 \
  --evidence "Verified schema and endpoint contract against source" \
  [--log path.log] [--test-run test.txt] [--e2e e2e.txt] [--screenshot shot.png]
```

- Inline text evidence (`--log`, `--test-run`, `--e2e`) is capped at `16 KiB`; media (`--screenshot`, `--video`) at `25 MiB`; stored PASS/AMENDED artifact copy at `48 KiB` gzipped.
- Lowering a previously recorded `U2` or `U3` impact class requires a human `--authorized` grant (`'<name> asked: <request>'`).
- To skip a non-floor gate, use `eris gate skip` with `--reason` (`>= 12` chars) and a valid `--authorized` grant (`'<name> asked: <request>'`, `doctrine:<posture>`, or `repo:no-eris-yaml` for `define-future`):

```sh
eris gate skip research \
  --issue ABC-123 \
  --reason "All libraries are already pinned in the lockfile" \
  --authorized "doctrine:business-as-usual" \
  --artifact docs/plan.md
```

## 3. Verify gates before closing (`eris gate check`)

Pass `--expect <comment-id>` right after `record` so `check` polls past short store read lag (~30s):

```sh
eris gate check --issue ABC-123 --profile spine --expect <comment-id>

# Terminal check with PR-scoped blocking asks
eris gate check --issue ABC-123 --gates premise-gate,plan-review,final-gates --pr 42
```

- Exit `0` when all gates, `@floor`, `@door`, and `@asks` rows pass; exit `3` when any check fails, drifts (`drift`), has open blocking asks (`@asks\topen`), or lacks an `R0` human `door-signoff`.

## 4. Tier-1 surfaces & kill-switch (`eris surface`)

```sh
# Summarize unlocked one-way actions and lock state across .claude/surfaces.yml
eris surface digest --since 24h

# Lock or unlock a surface immediately (human --authorized grant required)
eris surface lock auth --reason "Investigating regression" --authorized "Alice asked: freeze auth unlocks"
eris surface unlock auth --reason "Verified fix" --authorized "Alice asked: resume auth unlocks"
```

For error slugs (`doctrine-*`, `gate-*`, `surface-lock-*`), consult `https://docs.sibylline.group/eris/errors/index.md`.
