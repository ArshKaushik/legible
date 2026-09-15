# Phase 7 — Virtualisation

**Estimate:** 50–90K tokens · 25–45 min · two sub-phases
**Depends on:** 3c (5 and 6 ideally done first) · **Unlocks:** 11

## Goal

All 860 rows scrollable with no cap, and a keystroke costing O(viewport) instead of O(rows).

## The arithmetic

Each row is ~19 elements (`<tr>` + 12 `<td>` + nested chips and bars).

| Strategy | DOM elements | Diffed per keystroke |
|---|---|---|
| Render all 860 | **16,340** | 16,340 |
| Current `slice(0,400)` | 7,600 | 7,600 |
| Paginate @ 50 | 950 | 950 |
| **Virtualise** (900px viewport, 34px rows, overscan 10) | **~740** | **~740** |

Render-all is genuinely viable — 16k nodes is within budget and it is simpler code. The deciding
factor is the one interaction you care most about: a full reconcile of 860 × 12 is 40–120ms
against a 16ms frame budget, so every keystroke drops 3–7 frames. **You already hit this — it is
why `slice(0, 400)` exists.**

**Pagination is rejected on product grounds, not performance.** The priority ordinal and the
multi-level sort exist because the *order* is the information; chopping a ranked list into pages
destroys scanning down until rows stop being worth your time.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [7a](phase-7a.md) | `useVirtualizer` + fixed layout | 25–45K | 3c |
| [7b](phase-7b.md) | Sticky header, scroll preservation, cap removal | 25–45K | 7a |
