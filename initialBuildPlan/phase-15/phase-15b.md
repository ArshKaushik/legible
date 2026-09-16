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
