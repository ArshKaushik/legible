# Phase 15f — Design-system and accessibility audit for Skill Analysis

**Depends on:** 15b, 15c, 15d, 15e · **Unlocks:** —
**Estimate:** 30–65K tokens · 15–30 min
**Run with:** `/model sonnet` · `/effort high`

## Goal

Run the same mechanical checks phase 13 built against every new `/skill-analysis/*` route, and do the
one thing no script catches: look at the twelve new graphics directly.

## Why this is smaller than phase 13b

Phase 13 built the checks and the lint rules; this sub-phase spends them, it doesn't invent them.
`pnpm run audit` (checks 18–28, `phase-13/phase-13a.md`) already runs against the whole `src/`
tree, so it catches raw hex, bespoke tokens, dual-axis charts (`grep -c 'yAxisId'`), and missing
`isAnimationActive={false}` in the new Skill Analysis code for free. What's left is the part that
needs a human: axe, keyboard, dark mode, forced-colors, and screenshots — the same five-part pass
phase 13b ran, scoped to the thirteen new routes.

## Build / run

- `pnpm run audit` — fix anything the new Skill Analysis code trips, rather than adding suppressions.
- Keyboard-only traversal of all 13 routes; focus ring visible on every control, including the
  move checkboxes (15b) and the elicitation cards' any interactive elements (15d).
- `@axe-core/playwright` (already a dependency since 13b) against all 13 routes.
- `prefers-reduced-motion` honoured — confirm the hand-rolled SVG charts (`figTrack`,
  `drawChannels`, `figDumbbell`, `figMoved`) have no animation to disable in the first place, since
  `isAnimationActive={false}` only applies to actual Recharts marks.
- **Every chart has a `Figure` `tableView` disclosure** — by count, that's the two `drawScatter`/
  `drawPareto` tables already noted in 15c, `drawChannels`, `figTrack`, `figDumbbell`, `figDemand`,
  and the two `viewMarket` charts from 15e: eight disclosures across five routes.
- Screenshot all 13 routes at two desktop sizes, in both color modes (52 images total, matching
  13b's `7 routes × 2 widths × 2 modes = 28` precedent scaled up) — and **actually open them**.
  This phase carries more hand-rolled SVG than any prior one; phase 0's own history (a bar chart
  invisible for three rounds, caught only by looking) is the reason this step is not optional.
- Update `BUDGET.md` (mark 14a–14d, 15a–15f `✅` as they land) and
  `initial-build-plan-bug-report.md` with whatever this phase and phase 14 actually found —
  every phase before this one has found something; assume this one will too.

## Done means

`pnpm run audit` clean; axe clean on all 13 routes (or any residual gap documented with the same
reasoning phase 13b used for #133, not silently suppressed); 52 screenshots reviewed; the
bug-report's Open table has nothing this phase owns left outstanding, per the standing rule that a
phase cannot finish `✅` in `BUDGET.md` while its own known defects sit open.

## Verify

```bash
pnpm run audit
pnpm exec playwright test --grep skill-analysis   # or whatever the 13b screenshot harness is named
pnpm exec tsc --noEmit
pnpm run lint
pnpm test
pnpm run build
```
