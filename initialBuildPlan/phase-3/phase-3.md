# Phase 3 — The table, plain

**Estimate:** 80–140K tokens · 45–70 min · three sub-phases
**Depends on:** nothing (reads `database/harvest/` directly) · **Unlocks:** 4, 5, 6, 7, 8

## Goal

All 841 rows on screen with the right 11 columns (originally 12 — see the correction on
phase-3a) and the right cell treatments. **No filters, no
sorting, no virtualiser.** Getting the visual layer right before adding behaviour means later
phases debug behaviour, not appearance.

## Why it can run before phase 1

The table reads harvest data, which already exists. Only the *status* column needs phase 1, and
that lands in phase 9. Until then the status cell renders `untouched`.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [3a](phase-3a.md) | `normalize.ts`, `archetypes.ts`, `columns.tsx` | 30–50K | — |
| [3b](phase-3b.md) | `cells.tsx` — the 11 cell renderers | 30–50K | 3a |
| [3c](phase-3c.md) | Table shell + `JobsView`, all rows rendered | 25–45K | 3b |

## Decisions already made

- **`table-layout: fixed`** with explicit `size` on every column def. Auto-layout re-measures
  against whichever rows are visible, so column widths currently jitter as you filter.
- **Pre-sorted by `fit` desc at import time**, already done in `import_harvest.py`. Because
  `Array.prototype.sort` is stable, this reproduces `jobs.html`'s final `b.fit - a.fit`
  tiebreaker for free, with zero comparator config.
- `row.id` is the stable `{ats}_{job_id}` — never the array index.


---

### Correction, applied during 3c

**Deadline was merged into Posted, dropping the table to 11 columns.** Looking at the rendered
table (per this phase's own "screenshot, looked at" requirement — the user did the looking, since
the browser extension wasn't available this session) showed the Deadline column displaying the
exact same staleness word Posted already carried, on every row. `dl` (a real stated deadline) is
non-null on 0 of the current 841 rows.

This was not a new discovery: the original master plan's own "judgement calls, flagged rather
than decided" section named this exact redundancy and suggested the same fix ("One 'Posted'
column reading '27d · aging' says everything both say"), but deliberately left it as a decision
rather than applying it. Surfacing it here, confirming it with the user, and merging it is that
decision being made.

`postedLabel()` still shows a real `dl` when one exists (`"{days}d · due {dl}"`), so the merge
does not silently drop deadline data if the harvest ever produces one again — see
`src/lib/normalize.ts`.
