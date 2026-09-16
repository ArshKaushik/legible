# Phase 9b — The status control

**Depends on:** 9a, 8b · **Unlocks:** 9c
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort high`

## Build

**`src/components/jobs/status-select.tsx`** — stock `Select`, seeded with `—` plus all nine
labels from `STATUSES`. On change: write status, **stamp `applied` date if transitioning to
`applied` and no date exists**, then update.

Render `<Icon /> <span>{label}</span>` in the items — **not a nested `<StatusBadge>`**. A
`SelectItem` is already a row with `focus:bg-accent`; a solid `default` chip inside a highlighted
row double-encodes and `bg-primary` fights `bg-accent`. Only the trigger renders the real badge.

Split with `SelectGroup` on `statusIsOpen` — **"Needs you" / "Actioned"** — which surfaces the
semantics `hide actioned` depends on. This is also where the ten-glyph vocabulary gets *learned*:
the picker is the one place icon and label are guaranteed adjacent, so it teaches the shapes the
table then uses bare.

**Wire the status column** (already sortable via `statusRank` from 3a) and the notes textarea from
8b. **Wire `hide actioned`** — hides `save-later`, `applied`…`dropped`; keeps untouched,
`interested`, `reach-out`.

## Done means — the acceptance test for the whole rebuild

1. Set a status in Chrome
2. Open `localhost:3000/jobs` in **Safari**
3. **It is there**
4. `database/state.json` contains it and `changes.jsonl` has a matching line

Plus:
- marking one Brex `Staff Product Designer` applied leaves the **other two untouched** (the
  44-collision fix)
- a status change **does not reset table scroll**
- sorting by Status actually reorders

> **What the live run actually found (bug-report #105–109).** The acceptance test below was run
> for real, with Playwright, and it caught a genuine regression this phase introduced: merging
> status into rows makes a new array, and 7b had made the filtered array's IDENTITY the
> scroll-reset signal — so every status change scrolled the board to the top, which is precisely
> what "a status change does not reset table scroll" forbids. Fixed by naming the real signal
> (`resetScrollOn`, memoised on `filters`/`bits`) instead of inferring it from array identity.
> Re-measured: **900 → 900 → 900** across open, write and close, with a filter change still
> resetting to 0 and a sort still never firing the hook.
>
> Two further notes from that run, both worth keeping for anyone testing this table:
> `[data-index]` also matches Base UI's slider thumb, and Playwright auto-scrolls an off-screen
> row into view before clicking — with ~10 rows of virtualiser overscan above the viewport, that
> reads exactly like the sheet stealing the table's scroll. Pick a row inside the visible rect.
>
> Also dropped the `<dl>`'s Status row: with a real control at the top of the panel it was the
> same word twice (#106). The corpus note it carried became its own `In your corpus` row.

## Verify

```bash
# after setting one status in the browser:
jq '.jobs' database/state.json
jq -r '.ref' database/changes.jsonl | tail -1
```
