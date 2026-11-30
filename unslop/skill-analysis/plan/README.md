# Unslop: `/skill-analysis/plan`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab is labelled Calendar; the route is `plan`. The Passed/Missed toggles were not clicked.

## Audit

A strip of six month blocks with the reweight date as a line, then the month rows with their
checkpoints beside the stored month-by-month text. The month rows are the page's ledger and
are already clean. The strip was not:

1. The strip had the Channels timeline's problem: drawn at 720 units and stretched, so its
   labels were 18px, and each month's first item was cut at 15 characters ("M1 labelling pa…",
   "M5 visual direc…") inside blocks with room for twice that
2. The reweight line and its label were `--destructive` red. It is a plan date, not an error,
   and DESIGN.md keeps that colour for failures (bug #248)
3. Month names and the date label at weight 600

## What changed

- **Layout:** the strip draws at its measured width through `useDrawWidth`, now a shared hook in
  `src/components/viz/use-draw-width.ts` (moved out of the Channels timeline). Each block shows
  as much of its item as fits (about 6px a character): "M1 labelling pass", "M5 visual direction
  artifact". Item text 10px → 11px in a 24px block
- **Color:** the reweight line and label in the foreground colour, solid, so it still reads as
  the one decision point
- **Type:** month names and the date label at 500

`plan-timeline.tsx` is used only here. The truncation test now checks the new limit (20
characters at the 720px minimum).

## Left alone, on purpose

- **The current month's grey band and "This month":** the one place on the page that says where
  you are
- **Bold runs in the stored text:** each one is a move name or a checkpoint, which is what you
  scan for

## Suggestions

- **Link the strip to the rows:** clicking a month block could scroll to its row below; the strip
  and the rows show the same six months
- **Drop the stored "The Phase 5b queue laid on a calendar" line:** "Phase 5b" is a build-plan
  word that means nothing to the reader

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the strip's right half and the reweight line), `story-wide.html`
  (title, strip and the first rows)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds, one step (Color). The new width and
  untruncated items cannot be morphed (the drawing's viewBox changes); the after screenshots
  show them
