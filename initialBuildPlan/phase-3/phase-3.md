# Phase 3 — The table, plain

**Estimate:** 80–140K tokens · 45–70 min · three sub-phases
**Depends on:** nothing (reads `database/harvest/` directly) · **Unlocks:** 4, 5, 6, 7, 8

## Goal

All 860 rows on screen with the right 12 columns and the right cell treatments. **No filters, no
sorting, no virtualiser.** Getting the visual layer right before adding behaviour means later
phases debug behaviour, not appearance.

## Why it can run before phase 1

The table reads harvest data, which already exists. Only the *status* column needs phase 1, and
that lands in phase 9. Until then the status cell renders `untouched`.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [3a](phase-3a.md) | `normalize.ts`, `archetypes.ts`, `columns.tsx` | 30–50K | — |
| [3b](phase-3b.md) | `cells.tsx` — the 12 cell renderers | 30–50K | 3a |
| [3c](phase-3c.md) | Table shell + `JobsView`, all rows rendered | 25–45K | 3b |

## Decisions already made

- **`table-layout: fixed`** with explicit `size` on every column def. Auto-layout re-measures
  against whichever rows are visible, so column widths currently jitter as you filter.
- **Pre-sorted by `fit` desc at import time**, already done in `import_harvest.py`. Because
  `Array.prototype.sort` is stable, this reproduces `jobs.html`'s final `b.fit - a.fit`
  tiebreaker for free, with zero comparator config.
- `row.id` is the stable `{ats}_{job_id}` — never the array index.
