# Phase 5c — Reset, count, and the empty state

**Depends on:** 5b · **Unlocks:** —
**Estimate:** 20–35K tokens · 15–25 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

- **`reset filters`** is `setFilters(null)` — nuqs clears every key to its parser default. This is
  what makes the `fit: 0` vs `fit: 60` drift structurally impossible.
- **Count label**: `N of 860 roles`, written from inside the table draw so it cannot drift from
  what is rendered.
- **Empty state** using stock `Empty`: **not hypothetical** — the `fit ≥ 60` default already
  excludes 240 rows, so a couple more filters trivially reaches zero. Name which filters are
  active and offer a one-click reset.

## Done means

- reset returns the count to **620**, not 860 and not 636
- setting `fam=research` + `fit=95` shows the empty state, and its reset button restores rows
- active filters render as removable chips with a live count

## Verify

```bash
pnpm exec vitest run src/components/jobs/filter-bar.test.tsx
```
