# Unslop: `/skill-analysis/gaps`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab is labelled Diagnosis; the route is `gaps`.

## Audit

The page's two moments side by side: the capability scatter (the bottom-right box shaded, the
legibility-bound dots darkest) and the Pareto bars with the cumulative line. Muted grid, mono-
style ticks, one strong series per chart. Then the stored text and the three gap tables.
What was left:

1. The legends of both charts showed no swatch for the two series, only an empty gap before
   "legibility-bound gap", "capability-bound gap", "legibility" and "capability". The swatches
   read `--color-legibility`, which `ChartStyle` only defines inside the chart's own
   `data-chart` box, and the legend sits outside it (bug #246)
2. The paragraph spacing of the stored text was off the grid; fixed in `Prose` on the Findings
   run, so it already shows here

## What changed

- **Color:** the four swatches use the theme's chart colours directly (`bg-chart-5
  dark:bg-chart-1` for legibility, `bg-chart-2` for capability), the same tokens the charts'
  config uses, so the legend now matches the dots and bars in both modes

Shared pieces: `capability-scatter.tsx` and `pareto-chart.tsx` are used only here. The heading
tests (`gaps-headings.test.ts`, `heading-order.test.ts`) still pass; no heading changed.

## Left alone, on purpose

- **"Type C — outside either axis" opening on ", and unmovable by either axis":** the stored
  text lost its first clause before this app existed (bug #168); the heading is the documented
  workaround
- **Lower-case legend labels:** chart legends and axis notes are meta, and every chart in the app
  writes them this way
- **The Pareto's grey tail:** gaps past the 80% line drop to a lighter grey on purpose; the
  bars that matter stay strong

## Suggestions

- **Three tables at the bottom:** Type A and B sit side by side, Type C alone below with an empty
  right half. Type C is short enough to sit under Type A, closing the gap
- **One name for the corner:** the scatter calls it "You can do it. Nobody can tell.", the
  Findings 2×2 "12 skills here". One name across both would tie the pages together

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the scatter's legend), `story-wide.html` (title and both charts)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Color)
