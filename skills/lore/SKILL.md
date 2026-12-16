---
name: lore
description: Read, check, and sync Team Lore (Dionysus) — unspoken product/UX reflexes, house etymology, collective precedent, 90-day hosted moments, Dash /lore posture controls, and @Dionysus Slack workflows. Use before designing or building a surface, when clarifying unfamiliar house shorthand, or when operating hosted Lore in Early Access.
metadata:
  kind: guide
---

# Team Lore (Dionysus)

Dionysus (Lore) captures the unwritten rules that never make a PRD — product/UX reflexes, house etymology, team precedent, and short-lived episodic moments — across local developer machines, coding agents, Dash `/lore`, and Slack (`@Dionysus`).

Full documentation:
- Overview: `https://docs.sibylline.group/lore/index.md`
- Ambient Slack & posture: `https://docs.sibylline.group/lore/ambient-slack-and-posture/index.md`
- Moments & sync: `https://docs.sibylline.group/lore/moments-and-sync/index.md`
- Dash & integrations: `https://docs.sibylline.group/lore/dash-and-integrations/index.md`

## Availability (Early Access)

- Hosted Team Lore (`dionysus`) is operator-enabled per organization and requires **no Linear workspace** for core sync, Dash `/lore`, or ambient Slack.
- The `lore` CLI is distributed directly with Early Access (not published on public npm yet).
- Hosted sync and digest commands reuse your `eris login` member token. There are no public Eris CLI Lore subcommands and no hosted Olympus MCP Lore tools yet.

## 1. Check Surface Reflexes & Clarify House Terms (Local CLI)

Before designing or building a surface, check confirmed reflexes and scan your plan:

```sh
# Push reflexes for the current app/surface
lore reflexes --dir "$PWD" --compact

# Pre-build reflex diff against a plan or PRD
lore check path/to/plan.md --dir "$PWD" --json

# Record a 1-line waiver when a reflex intentionally does not apply
lore waive <slug> --reason "<why skipped here>" --dir "$PWD"

# Clarify unfamiliar acronyms, house idioms, or precedent before guessing
lore lookup "<term or question>" --json
```

Always obey each card's `temperature`:
- `operational` — apply directly to design, code, or workflow (or waive explicitly in one line).
- `cultural` — informs tone and framing.
- `chatham_house` — **comprehend only; never repeat or quote in public docs, external PRs, or customer/partner channels.**

## 2. Sync With Hosted Team Lore & Opt-In Moments

Share curated cards, decisions, and manifest fingerprints across your organization's `DionysusTenant` (requires a human member token from `eris login`; service tokens are refused with `403 lore_member_required`):

```sh
# Pull team changes, three-way merge, and push local confirmations and manifests
lore sync

# Opt in for this run only to pull/push 90-day episodic moments
lore sync --share-moments

# Inspect the 7-day text-free Slack shadow digest from the terminal
lore ambient-digest --days 7
```

Key sync & privacy invariants:
- `--share-moments` is **opt-in per invocation and never remembered**. Plain `lore sync` never sends or pulls moments.
- Moments are always `chatham_house`, expire after **90 days** (pruned on write, filtered on read), scrub secrets, and drop legal, HR, health, and pay topics deterministically.
- The host attributes pushed moments to the verified member token (`<memberId>:<uid>`); `chatham_house` cards can never be downgraded (`chatham_locked`), and org-wide `retire` / `compost` decisions require an org admin.

## 3. Operate Ambient Slack (`@Dionysus`) & Dash `/lore`

- **Posture ladder:** Every Slack channel starts in **`shadow`** (observes, logs counterfactuals, never speaks uninvited). Org admins raise internal channels to **`propose`** or **`autonomous_safe`** in `dash.sibylline.group/lore` (Overview tab). Anyone can revert a channel immediately with `@Dionysus mute`.
- **`external_shared` firewall:** Channels shared outside the workspace, containing guests, or with unreadable/stale metadata are mechanically locked to `shadow` — zero uninvited speech, zero moment capture or recall, zero `dionysus.session@1` tools, and zero Chatham House lore in mention replies.
- **Member `:+1:` confirmation:** Work proposals in `propose` channels (`yak`, `socrates_decision`, `linear_issue`) and Demeter cloud run proposals (`demeter_assign_session`, `yak_expedite`) require a live-verified active member's `:+1:` reaction (unlinked Slack users receive a one-time 10-minute link to `dash.sibylline.group/slack/link`). Demeter runs launch with a deterministic idempotency key and a fixed template prompt — no Slack or LLM prose reaches the sandbox.
- **Social backoff & rituals:** A `:-1:` reaction on an uninvited bot post raises the channel's `reply_floor` (`+0.07`) and lowers its daily budget (`-1`). Timed `@Dionysus` mentions schedule reminders (1 min–90 days, max 50/org) with optional read-only GitHub/Linear checks for full members in internal channels.
- **Dash `/lore` tabs:** **Overview** (summary figures, channel posture controls, 7-day text-free shadow digest), **Team Lore** (`/lore/items`, read-only with verbatim receipts — curate via `lore swipe`), and **Moments** (`/lore/moments`, read-only 90-day quotes).
