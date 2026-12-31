---
name: lore
description: Read, check, and sync Team Lore (Dionysus) — unspoken product/UX reflexes, house etymology, collective precedent, 90-day hosted moments, opt-in hosted collective dreaming (lore dream --share-excerpts), Dash /lore posture controls, Last dream proposals and personality sliders, link_triage, and @Dionysus Slack workflows. Use before designing or building a surface, when clarifying unfamiliar house shorthand, or when operating hosted Lore in Early Access.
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

## 3. Share Excerpts With Hosted Collective Dreaming (Opt-In)

Hand this machine's stripped, secret-scrubbed session text to your organization's hosted dream instead of extracting cards with your own `GEMINI_API_KEY` (needs `eris login`):

```sh
# Preview: how many excerpts, in how many pushes. Sends nothing.
lore dream --share-excerpts

# Send them (`POST /v1/lore/harvest`)
lore dream --apply --share-excerpts

# Nightly harvest that shares excerpts (needs --with-schedule, not --local-only)
lore init --yes --with-schedule --share-excerpts
```

- **Opt-in every run:** plain `lore dream` shares nothing. A push holds at most `100` excerpts of `4,000` characters; the host keeps an unread excerpt for `14` days.
- **Cursors move only after the host took the text.** If a push is refused or unclear, the documents stay pending and the command exits `1`: run it again.
- **`409 lore_dream_off`:** hosted dreaming is off for the org, nothing was kept, and the run dreams locally as before. Only the platform operator can turn it on; neither the seat nor an org admin has anything to fix.
- **What it makes:** the hosted dream adds `unreviewed` cards, keeps up to `10` verbatim episodic moments per run from opted-in chat transcript excerpts (attributed solely to the verified member who submitted each excerpt, never shown to the model, scrubbed and filtered for private topics, and pulled back via `lore sync --share-moments`), and only *proposes* merges, composts and retirements. Read them with `GET /v1/lore/dreams`; an org admin accepts or dismisses each under **Last dream** in Dash `/lore` (accepting retires the card, which teammates get on their next `lore sync`).

## 4. Operate Ambient Slack (`@Dionysus`) & Dash `/lore`

- **Posture ladder:** Every Slack channel starts in **`shadow`** (observes, logs counterfactuals, never speaks uninvited). Org admins raise internal channels to **`propose`** or **`autonomous_safe`** in `dash.sibylline.group/lore` (Overview tab). Anyone can revert a channel immediately with `@Dionysus mute`.
- **`external_shared` firewall:** Channels shared outside the workspace, containing guests, or with unreadable/stale metadata are mechanically locked to `shadow` — zero uninvited speech, zero moment capture or recall, zero `dionysus.session@1` tools, and zero Chatham House lore in mention replies.
- **Member `:+1:` confirmation:** Work proposals in `propose` channels (`yak`, `socrates_decision`, `linear_issue`) and Demeter cloud run proposals (`demeter_assign_session`, `yak_expedite`) require a live-verified active member's `:+1:` reaction (unlinked Slack users receive a one-time 10-minute link to `dash.sibylline.group/slack/link`). Demeter runs launch with a deterministic idempotency key and a fixed template prompt — no Slack or LLM prose reaches the sandbox.
- **Social backoff & rituals:** A `:-1:` reaction on an uninvited bot post raises the channel's `reply_floor` (`+0.07`) and lowers its daily budget (`-1`). Timed `@Dionysus` mentions schedule reminders (1 min–90 days, max 50/org) with optional read-only GitHub/Linear checks for full members in internal channels.
- **Personality settings:** Six numbers per channel (`humor` 75, `sarcasm` 65, `chattiness` 35, `proactivity` 40, `brevity` 80, `honesty` 90 with a floor of 90) set by sliders in Dash `/lore` or by asking `@Dionysus` (mention or an untagged address) by a linked member; an org admin can set the org-wide default. Chattiness and proactivity set the reply/work floors and daily budgets, sarcasm sets the bait floor, and the room's `:-1:` or silence lowers the stored chattiness/proactivity (praise stops at 40). Non-internal channels read fixed values.
- **`link_triage` channel mode:** Ask `@Dionysus` to switch it on for an internal channel. Each dropped link (up to 2 per burst) is previewed, a draft picks an open Linear project or a team's Backlog by number, and a thread proposal waits for a linked member's `:+1:` (or a reply naming another project/team, which moves it). The confirmed issue files with a structured body, Backlog state, assignee, priority, estimate, Spike/Feature label and media. `@Dionysus mute` switches every mode off.
- **Session tools:** `dionysus.session@1` has a fixed 20-tool catalog. `link_preview` opens only public https links posted in the question, thread or channel (SSRF-guarded, redirects re-checked, 64 KiB, 5 s); threads reach the agent with the first message labeled the parent, so "thoughts?" is about it. `yak_file` also works from an untagged message addressed to the bot, `yak_lookup` maps an observation id to its issue, and `yak_expedite` accepts that `observation` to propose a paid, `:+1:`-gated run for a fresh yak.
- **Dash `/lore` tabs:** **Overview** (summary figures, channel posture controls and settings sliders, 7-day text-free shadow digest, **Last dream** with admin Accept/Dismiss of open dream proposals), **Team Lore** (`/lore/items`, read-only with verbatim receipts — curate via `lore swipe`), and **Moments** (`/lore/moments`, read-only 90-day quotes).
