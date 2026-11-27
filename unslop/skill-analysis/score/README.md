# Unslop: `/skill-analysis/score`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab is labelled Scorecard; the route is `score`.

## Audit

A claim with a black rule, the stored method text and tables, and one figure beside them: the
dumbbell of the 16 most-asked skills, filled dot for what you can do, hollow for what anyone can
see. Grayscale, one accent, no decoration. What was left:

1. The dumbbell was drawn at 640 units and shrunk into its ~450px column, so its skill names
   rendered at about 8px and the legend at 7px, smaller than any other text on the page
2. The legend's "what you can do" at weight 600, against 400 for its other half
3. A typo in the stored text: "The your answers were discursive" (bug #249)

Already fixed by earlier runs and visible here: the stored text's spacing on the 4px grid
(`Prose`, Findings run).

## What changed

- **Layout and type:** the dumbbell draws at its column's measured width (`useDrawWidth`, never
  under 440), so one unit is one pixel and the skill names keep their 11.5px. The extra
  label size comes out of the plot area, which is still 56px per score step at 1440. Below 440
  (phones) it scales down from 440 instead of from 640, so labels there grow too (6px → 9px)
- **Type:** the legend's filled half at 500, told apart by colour
- **Copy:** "The your answers" → "Your answers" in `caveat.html`

The chart became a client component for the measurement. It renders at 440 on the server and
fits its column on hydration. `dumbbell-chart.tsx` is used only here; its tests pass unchanged.

## Left alone, on purpose

- **Lower-case skill names in the chart:** they are the stored capability names, and every chart
  in the app writes its labels this way (same call as the Diagnosis run)
- **Bold runs in the stored text:** "only from our conversation", "only from artifacts" are the
  method's own emphasis
- **"design financial experiences" in italics:** it quotes a job ad, not emphasis

## Suggestions

- **Name the scores on the dumbbell:** its ticks are bare 0–4, while the method table beside it
  says what each step means ("aware, cannot execute" … "sets direction"). Short tick names, or a
  link to that table, would let the chart read on its own

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the dumbbell), `story-wide.html` (title, claim and dumbbell)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Type). The width change cannot
  be morphed in CSS (the drawing's viewBox changes), so the video grows the labels to their new
  rendered size in place and drops the legend weight; the after screenshots show the real layout
