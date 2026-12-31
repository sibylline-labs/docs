# Cold-Reader Evaluation Protocol

This protocol measures whether `docs.sibylline.group` actually answers the **21 canonical buyer questions** (`DOCS-US-1` – `DOCS-US-21` in [`./buyer-stories.json`](./buyer-stories.json)) for a cold human buyer or external AI chat evaluator—not just whether a fact exists somewhere inside the repository.

---

## 1. Why Bounded Cold-Reader Evals Matter

Full-corpus audits hide discovery failures. At the Dec-31 baseline (`cbb7572`), 6 of 18 underlying capability clusters existed somewhere across 109 pages, yet **5 of those 6 degraded to `PARTIAL`** under a realistic external chat-UI fetch budget because `/llms-full.txt` (`1.81 MB`) overflowed context limits and `/llms.txt` forced multi-hop index traversal before opening a single guide.

Running both **`bun run audit:docs`** (fast structural & hygiene telemetry) and **bounded cold-reader evaluations** (real fetch-constrained buyer discovery) keeps both layers honest.

---

## 2. Rules of Engagement

Every cold-reader run evaluates one pillar (or the full 5-pillar suite in parallel) under strict isolation:

1. **Zero prior context.** Each evaluator starts in a fresh context window with no access to local source code, private repositories, or prior chat history—only the target site URL (live `https://docs.sibylline.group` or a local built preview) and the `buyerQuestion`s from `eval/buyer-stories.json`.
2. **Hard fetch budget: max 5 URL fetches per pillar group.** Evaluators begin at `/`, `/llms.txt`, or `/llms-overview.txt`—just like a real buyer or external ChatGPT/Claude Web session—and may fetch at most **5 URLs total** per pillar.
3. **Quote-locked evidence.** Every verdict cites exact fetched URLs and verbatim quoted lines proving each `passCriteria` item. Never infer or extrapolate beyond quoted text.
4. **No credit for unreachable pages.** If the answer exists on a deep reference page the evaluator could not discover within 5 fetches, score the story `PARTIAL` or `FAIL` and record a **Discovery / IA gap**.

---

## 3. Scoring Rubric

| Verdict | Definition |
|---|---|
| **`PASS`** | Every `passCriteria` point in `eval/buyer-stories.json` is answered directly with verbatim evidence within ≤ 5 URL fetches—clear buyer outcome, concrete mechanism, and runnable command/code/config or verifiable proof. |
| **`PARTIAL`** | The capability is named or conceptually summarized, but misses a required proof point (e.g., no runnable code/config, missing threat-model boundary, or buried behind index hops past the 5-fetch budget). |
| **`FAIL`** | Missing, contradicted by another page, actively undermined by an unresolved caveat, or completely unreachable within 5 fetches. |

### Gap Classification (Required for Every `PARTIAL` or `FAIL`)

Classify every non-`PASS` finding into one of two buckets so iterations stay honest:

- **Docs / IA / Discovery Gap:** The product already solves this, but copy, navigation, `/llms-overview.txt`, `/llms.txt`, or cross-links failed to surface it clearly. **Action:** Fix in `sibylline-labs/docs`.
- **Product / Control-Plane Gap:** The underlying product or control plane does not yet ship the capability, or holds a genuine operational boundary. **Action:** Document the real boundary calmly in `<product>/concepts/known-limitations.mdx` (never oversell) and track the product work in the owning repository.

---

## 4. Reference Baseline (`cbb7572`, Dec-31)

| Metric | Pre-Overhaul Baseline (`cbb7572`) |
|---|---|
| **Cold-Reader Score (≤ 5 fetches)** | **2 PASS · 15 PARTIAL · 4 FAIL** (`9.5%` pass rate) |
| **Only Passing Stories** | `DOCS-US-13` (Socrates human audit trail), `DOCS-US-16` (Event Bus vs long polling) |
| **Corpus Size** | `109` `.mdx` pages · `201,594` words (`1,849.5` avg words/page) |
| **Use-Case / Outcome Guides** | `0 / 109` (`0.0%`) |
| **CLI / Wire Reference Share** | `59 / 109` (`54.1%`) |
| **Internal Infra Leaks** | `61 / 109` (`56.0%`) |
| **`llms-full.txt` Size** | `1.81 MB` (`~473K` tokens) |
| **`llms.txt` Discovery** | `18` undescribed sub-indexes (zero single-fetch overview) |

---

## 5. How to Run an Evaluation Iteration

1. **Snapshot structural health first:**
   ```sh
   bun run audit:docs --json
   ```
   Confirm `findings` is `[]` and verify collection counts, guide share, and `/llms-overview.txt` byte budget (`<= 32 KiB`).
2. **Fan out 5 isolated cold-reader evaluators** (one per pillar in `eval/buyer-stories.json`: `Formal Gates & Doctrine`, `Olympus MCP`, `Socrates & Ambient Lore`, `Event Bus`, `Mandate`) against `https://docs.sibylline.group` with a hard 5-fetch budget per evaluator.
3. **Compile the delta scorecard:**
   - Record `PASS / PARTIAL / FAIL` counts and per-story transitions (`PARTIAL → PASS`, etc.) with exact fetch count and cited URLs.
   - Separate remaining `PARTIAL` / `FAIL` items into **Docs Gaps** (fix in this repo) vs **Product Gaps** (keep honest in `Known limitations` and route to the product tracker).
4. **Iterate from a clean base:**
   - Fix Docs Gaps following [`WRITING-DOCS.md`](../WRITING-DOCS.md).
   - Run `bun scripts/ci.ts`, deploy via `cf deploy dist`, and re-run only the affected pillar(s) to confirm the delta live.
