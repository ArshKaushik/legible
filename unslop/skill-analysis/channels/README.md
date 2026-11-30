# Unslop: `/skill-analysis/channels`

**Date:** 2026-11-26 · **Mode:** polish, light slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

## Audit

The five routes drawn against the six-month window (the one hard deadline in black, the rest in
grey, today and the reweight date as lines), a cost table, then the stored text. Grayscale, one
accent. What was left:

1. The timeline was drawn at 720 units and stretched to the full content width, so every label
   grew with it: at 1440×900 route names were 22px, month labels 19px and the lane notes 18px,
   larger than the page's own helper text. The chart alone filled the first screen
2. Route names at weight 600
3. Lower-case values starting cells and lines ("tier 3-ish", "medium-high"), while the stored
   "Desirability against probability" table further down writes "Tier 3-ish", "Medium-high"

## What changed

- **Layout:** the timeline draws at its box's measured width (never under 720), so one unit is
  one pixel and the labels keep their 11–13.5px sizes; the extra width goes to the months.
  Below 720 it scales down as before. At 1440×900 the cost table now starts on the first screen
- **Type:** route names at 500
- **Copy:** the cost table's Desirability and Chance cells and the timeline's lane notes start
  with a capital ("Tier 3-ish, probability medium-high"), matching the stored table

The timeline became a client component for the measurement (`ResizeObserver`). It renders at
720 on the server and widens on hydration, so on a cold load the drawing settles once.
`channel-timeline.tsx` is used only here; its tests pass unchanged (jsdom keeps the 720 width).

## Left alone, on purpose

- **The two stored-text sections side by side:** the right one ends long before the left, but
  they are independent sections, which is what `Pair` is for

## Suggestions

- **Measure the other fixed-width SVGs the same way:** the Moves track (720 units, centred) and
  the Findings 2×2 are capped instead. The hook moved to `src/components/viz/use-draw-width.ts`
  on the Calendar run, so they could use it too
- **The table under the timeline** repeats each route's desirability, probability and share,
  which the timeline's left column already shows. It could keep only "What you give up"

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the timeline's labels), `story-wide.html` (title and timeline)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds, one step (Type). The width change cannot be
  morphed in CSS (the drawing's viewBox changes), so the video marks the oversized labels and
  shows the weight change; the after screenshots show the new size
