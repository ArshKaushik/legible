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

## Built — annotations against the spec

Logged as #182–#187 in `initial-build-plan-bug-report.md`.

**`scripts/visual-sweep.mjs` had the same hardcoded-route-list bug audit check 26 was fixed for
in 15a (#151), in a second tool that fix never reached.** Its `ROUTES` was a 7-item array scoped
to the job board, written before `/social` or `/skill-analysis` existed. Fixed at the root: it now
derives `ROUTES` from the same three nav tables check 26 already reads, covering all 27 app routes
by default, with a `--routes=` override for a scoped run (used here for the 13 Skill Analysis
routes).

**One systematic, confirmed-harmless finding across all 26 light+dark combinations:** every
Skill Analysis route flags `SkillAnalysisNav` as overflowing its container by a constant 8px. This
is the `-mx-2`/`px-2` "let the active pill bleed into the gutter" trick — the app's own primary
`Rail` already uses the identical classes (`rail.tsx:94`) and was never flagged only because it
sits outside `<main>`, the only region this sweep's overflow probe scans. Confirmed by screenshot:
no visible clipping. Documented as the sweep script's second known false positive.

**axe against all 13 routes, Agentation excluded.** The first pass (dev toolbar included) returned
82 "violations"; every one of six categories traced to the toolbar's own markup, confirmed by DOM
inspection before excluding `div:has([class*="toolbarContainer"])` and re-running. The real count
is 17 across 13 routes, of which:
- **2 are new, real, fixed:** `scatter-table.tsx` and `freq-chart.tsx` both had a component-level
  heading one level too shallow for whichever page mounts them (both now `h3`, with Market gaining
  the `h2` it was missing before `FreqChart`).
- **2 more are new, real, fixed:** Plan and Corpus both jumped straight from their own `h1` to a
  `h3` embedded in their source-authored Prose content, with no page-level `h2` between — unlike
  Findings/Diagnosis/Channels, which already wrap their Prose in one. Fixed by adding that `h2`;
  the source content itself was not touched.
- **The remaining 13 are two RECURRENCES of already-documented, deliberate boundaries**, not new
  defects: the nav badge's color-contrast (4.34:1 — the exact ratio #133 already found and left
  open, in a new location) and `empty-table-header` on tables whose empty `<th>` is verbatim in
  the extracted source content (`moves.json`, `corpus-map.html`), the same "not a port defect"
  reasoning #153/#168 already established.

**Keyboard traversal** (25 tabs each, 5 representative routes): every stop had a visible focus
ring. **`prefers-reduced-motion`**: confirmed, not assumed — no hand-rolled SVG chart in this
group uses a CSS `@keyframes` animation anywhere (`getComputedStyle(el).animationName` queried on
every SVG descendant under a simulated `reduced-motion: reduce` context). **`tableView`
disclosures**: 8 confirmed live across the 6 routes that carry one, matching the spec's own count
exactly once Moves (which the spec's "five routes" phrasing omitted) is included.
