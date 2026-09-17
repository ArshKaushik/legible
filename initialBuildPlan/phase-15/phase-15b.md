# Phase 15b — Work views: Now, Queue, Moves

**Depends on:** 15a · **Unlocks:** —
**Estimate:** 40–65K tokens · 20–35 min
**Run with:** `/model sonnet` · `/effort high`

## Goal

The three views the prototype groups as "Work" — the current-month status, the six-move queue
with its cumulative-hours chart, and the move checklist wired to state that already exists.

## Build

**`src/app/skill-analysis/now/page.tsx`** — `viewNow` (`dashboard.html:3078–3183`, read in full before
building — only its start line was confirmed during planning). Uses `currentMonth()`
(`dashboard.html:3065–3076`), which walks `DATA.months` against the real current date. Read this
function's date-matching logic carefully: it has a fallback branch for when today's month isn't in
the data at all (falls through to the first month whose timestamp is `>=` today, then to the last
month if none match) — reproduce all three branches, not just the happy path.

**`src/app/skill-analysis/queue/page.tsx`** — `viewQueue` (`dashboard.html:3184–3327`, read in full).
Hosts `figTrack` (`dashboard.html:2908–2933`): a segmented proportional bar across `DATA.queue`'s
six moves, no native Recharts equivalent — build it as a hand-rolled `<svg>` (segment width
proportional to `m.hi / total`, the first two segments filled to mark "half the problem closes
here") wrapped in `ChartContainer` for the tooltip/legend chrome, same treatment the job board's
`FitHistogram` gave its brushable bars. Preserve the "half the problem" marker line at the
18-hour mark (`dashboard.html:2925–2929`) and the total-hours label.

**`src/app/skill-analysis/moves/page.tsx`** — `viewMoves` (`dashboard.html:4316–4347`, read in full).
Renders `CONTENT.moves`'s six `{id, title, html}` fragments via `dangerouslySetInnerHTML` — each
is a finished HTML fragment (prose + an inline `<table>`) with no further structure to extract,
unlike `elicitation`. Pair each move's rendered card with a checkbox wired to `move.set`
(`patch.ts:33`, already built) keyed on `id` (`M1`…`M6`) — this is the one view in this sub-phase
that touches interactive state, and `move.set`/`checks.set` both already exist in the schema with
no changes needed (see phase 15's own "one fact" section).

## Done means

All three views render against `database/harvest/skill-analysis.json` and
`database/content/skill-analysis/moves.json` (not hardcoded fixtures), the queue chart's segment widths
sum correctly and the 18-hour marker lands at the right x position for whatever `DATA.queue` sums
to, and checking a move in `viewMoves` persists across a reload in a different browser — same
cross-browser proof every other status control in this app gets.

## Verify

```bash
pnpm exec vitest run src/app/skill-analysis/now src/app/skill-analysis/queue src/app/skill-analysis/moves
pnpm exec tsc --noEmit
# look at /skill-analysis/queue directly — a segmented-width chart is exactly the kind of thing
# that renders wrong in a way no assertion catches (see phase 0's own "look at it" lesson)
```

## Built — annotations against the spec

Three factual errors in the spec above, all caught by reading the source rather than trusting
the paragraph, plus one real bug found only by screenshot. Logged in full as #154–#157 in
`initial-build-plan-bug-report.md`.

- **`figTrack` does not live in Queue.** `grep`ing `figTrack(` shows it called exactly once,
  inside `viewMoves` (`dashboard.html:4329`), never inside `viewQueue`. Queue is its own,
  considerably larger interactive sortable table (below); the chart moved to
  `src/app/skill-analysis/moves/page.tsx` via `MoveTrack`.
- **Moves has zero interactive state, not "the one view that touches it."** `grep`ing
  `isDone(`/`setDone(` shows both used only in `viewNow`'s `queueRowCompact`
  (`dashboard.html:3162–3166`) and `viewQueue` (`3241–3245`, `3283`) — never in `viewMoves`.
  The checkbox described here for Moves belongs to Now and Queue instead; `moves/page.tsx`
  renders six `<details>` with no checkbox at all.
- **`viewQueue` is a full sortable 8-column table with a live progress summary**, not a page that
  merely "hosts" a chart — click-to-sort on four columns, shift-independent single-column sort,
  a stable plan-order tiebreak, and a summary strip (`Hours remaining` / `Hours done` / `Moves
  cleared`) with a progress bar that updates as checkboxes toggle. Built as `QueueView`.
- **The 18-hour marker is derived, not hardcoded a second time.** `queue[1].cum_hi` (the second
  move's own cumulative-hours field) equals 18 in the committed data; `MoveTrack` computes
  `halfPoint = queue[1].cum_hi` instead of repeating the literal, so it cannot silently disagree
  with the queue if the hours ever change.
- **`MoveTrack` does not use `ChartContainer`.** The first version did, and the chart rendered as
  invisible blank space — recharts 3.x's `ResponsiveContainer` no longer clones width/height onto
  its child, deliberately rendering it inside a `{width:0, height:0, overflow:'visible'}` div that
  only works for real Recharts primitives reading a React context internally. A hand-rolled `<svg>`
  never reads that context, so it collapsed to 0×0. Fixed by using the exported `ChartStyle`
  sub-component directly (the one piece of `ChartContainer` this component actually needs) with a
  manually-set `data-chart` attribute, sizing the `<svg>` with plain Tailwind classes instead of
  going through `ResponsiveContainer` at all. Logged as #158.
- **Table-overflow bug, found only by screenshot** (not by `tsc`, lint, or any test): the queue
  table's rightmost columns were invisibly clipped with no scrollbar. Root cause was two-fold —
  a redundant `overflow-hidden` wrapper stacked around `Table`'s own already-`overflow-x-auto`
  container, compounded by the page's `max-w-3xl` constraint on content whose natural width
  exceeded it — plus, once those were removed, a second layer: the stock `TableCell` bakes in
  `whitespace-nowrap` (`ui/table.tsx`), so the `Move`/`Unlocks` columns' long prose forced its own
  min-content width regardless of any percentage width hint on the header. Fixed by matching the
  prototype's own `.qtbl` column-width rule (`dashboard.html:253–254`, `width:32%`/`width:20%`)
  and overriding `whitespace-normal` on exactly those two cells, plus `hidden lg:table-cell` on
  `#`/`Cumulative` (matching the prototype's own `hide-sm` on the same two columns).
