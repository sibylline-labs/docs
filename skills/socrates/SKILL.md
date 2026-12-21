---
name: socrates
description: Consult living documentation and Canon before planning, classify and submit architectural decisions or practices for review, and resolve closed review Epics in Linear using eris socrates. Use on projects enrolled in Socrates.
metadata:
  kind: guide
---

# Consult, capture, and resolve decisions with Socrates (`eris socrates`)

Socrates keeps an organization's Canon (including House NFR Defaults) and each project's living documentation (1-Pager, Load-Bearing Decisions, Key Assumptions, Retro Findings, and Practices) accurate inside Linear through structured `rubric@v4` candidate classification and daily `Harmonize` review Epics. When enabled, the Linear Agent (`@Socrates` in Linear threads) answers against those same docs.

Full documentation: `https://docs.sibylline.group/socrates/index.md` and `https://docs.sibylline.group/socrates/cli-reference/index.md`.

## Prerequisites

Ensure `@sibylline-labs/eris` (latest, on Bun `>= 1.4.4`) is installed, signed in (`eris login` -> `eris whoami`), at least one Linear project is enrolled (`Socrates › Enrolled` label, `eris socrates enrol <project>`, `eris socrates settings enrolment <project>`, or Dash `/socrates/projects`), and the four Socrates skills are installed globally:

```sh
eris skills install eris-socrates socrates-consult socrates-capture socrates-resolve
```

Inspect exact flags for any subcommand at any time via `eris socrates <verb> --help` (or `eris socrates <verb> --help --json`).

## 1. Consult before planning or deciding (`eris socrates consult`)

Before writing a plan, choosing an architecture, or changing conventions on an enrolled project, read its living docs and Canon:

```sh
# Read Canon (including House NFR Defaults), 1-Pager, Load-Bearing Decisions,
# Key Assumptions, Retro Findings, and Practices
eris socrates consult --brief

# Read Canon specifically when touching organization-wide house rules or NFR-* rows
eris socrates consult --canon
```

- On multi-project organizations, pass `--project <name>` (`<= 255` chars; if omitted, the refusal lists enrolled projects).
- Cite the document and entry ID/title for every recorded rule you rely on. If the living docs do not cover a question, state plainly that it is not confirmed in Socrates — never invent a house rule.
- Treat entries in open review Epics (`eris socrates status`) as pending, not settled. If a plan departs from Canon, a House NFR row, or a settled entry, confirm with your user first and capture the departure as a `--kind conflict`.

## 2. Classify locally (`eris socrates classify`)

At the end of a work session (or when asked to record decisions), inspect `eris socrates status` and check unprocessed commits via `eris socrates discover`. Draft each candidate statement in the voice of its target doc **before** classifying, then score it locally under `rubric@v4` (zero network writes):

```sh
# Inspect the rubric@v4 questions and enum answers first
eris socrates classify --help

# Score a decision or practice candidate locally
eris socrates classify \
  --title "Short claim title (<= 80 chars, backtick dotted tokens)" \
  --statement "Clear single-line statement in living-doc voice (<= 4000 chars)" \
  --source "https://github.com/acme/repo/pull/42" \
  --project "Core Platform" \
  --answer <question>=<answer> ...
```

- Never reword a candidate statement just to game a rubric score or gate (`rubric@v4` runs six mechanical detectors, conditional `owning_layer` on `observed` premises, and conditional `premise_basis` on consequential claims).
- `--kind prd` and `--kind conflict` are routed directly to review without `--answer` flags (follow the statement grammar in `eris socrates classify --help`).
- Only a `rejected` gate verdict carries an override affordance in `meta._links.override` (`--override <gate>=<one-line reason>`).

## 3. Submit for review (`eris socrates submit`)

Submit approved candidates (or all `next:`-recommended candidates in unattended runs) using the exact answers stamped by `classify`:

```sh
eris socrates submit \
  --title "..." \
  --statement "..." \
  --source "https://github.com/acme/repo/pull/42" \
  --project "Core Platform" \
  --answer <question>=<answer> ... \
  --fragment src/auth/verify.ts#L10-L45
```

- Every `--fragment <path>#L<x>[-L<y>]` must reference committed lines matching `HEAD` in the current git repository (`<= 5` fragments). Cite external repos via `--evidence`. Inspect stored fragments with `eris socrates evidence <fragment-id>`.
- If a decision genuinely cannot be expressed by the rubric's enum questions, submit it with `--unfit --hypothesis "<why, <= 1000 chars>" [--evidence-file <path|->] [--fragment ...]` (decisions only).
- Outbound Gitleaks secret hits (`socrates-secret-detected`) fail closed and cannot be overridden; never strip redactions without explicit user direction.
- Track a submitted candidate with `eris socrates status --candidate <id>` — once resolved (or written directly as a practice), it returns `doc_url` and `entry_id` alongside `state` and `issue_url` (plus `held_until` when deferred by the verbosity cap).
- After processing every commit from a full `eris socrates discover` pass, advance the repo cursor with `eris socrates discover --advance <sha>`.

## 4. Resolve closed review Epics (`eris socrates resolve`)

Only resolve an Epic **after** a human reviewer has closed it in Linear:

1. Check if hosted auto-resolve (`auto_resolve: on` in `eris socrates settings policy` or a **Socrates** comment on the Epic) already applied it.
2. Read every child issue and its comments in Linear:
   - `Done` with no reviewer edit comment -> applies as filed.
   - `Done` decision with a wording/target edit -> pass `--amend <child>=<json-path>` (JSON object with `title`, `statement`, `target` in `lbd | ka | practices`, and optional `source_comment`) or confirm with your user if manual doc edits are needed.
   - `Done` conflict -> latest reviewer comment must be the settled standalone prose to propagate to linked sites.
   - `Canceled` -> recorded as rejected; still-open children carry over to a new Epic.
3. Execute resolution and report the receipt:

```sh
eris socrates resolve <EPIC-KEY>
```

## 5. Administer enrolment, policy, and health (`eris socrates enrol`, `settings`)

- Enrol or unenrol projects (admin only): `eris socrates enrol <project> [--remove]` or `eris socrates settings enrolment [<project> [--remove]]` (bare `settings enrolment` lists enrolled projects with `source: "label" | "stub"`).
- Inspect or update policy (admin only for writes): `eris socrates policy [--cached]` and `eris socrates settings policy [... --preview]` (dry-run diff before saving with CAS `expected_version`).
- Inspect Canon, filing team, health, and no-credit usage: `eris socrates settings canon [--doc <id> | --clear]`, `eris socrates settings team <team> [--project <name>] | --clear`, `eris socrates settings health` (includes Linear OAuth `scopes` and `unjudged_entries`), and `eris socrates settings usage`.
- Audit Canon (admin only): `eris socrates dream [--team <key|id>] [--dry-run | --apply]` (defaults to `--dry-run`; `--run <id>` polls an existing run; `--reset-tombstones [--hash <8hex>] [--apply]` counts or clears rejected cooldowns).

For error slugs (`socrates-*`), consult `https://docs.sibylline.group/eris/errors/index.md` or `https://docs.sibylline.group/socrates/troubleshooting/index.md`.
