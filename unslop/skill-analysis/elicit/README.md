# Unslop: `/skill-analysis/elicit`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab is labelled Elicitation; the route is `elicit`.

## Audit

The record of 13 answers with an index box that links to each one, and beside it the claim and
the moved-scores chart (three black lines up, one red line down). Grayscale apart from that one
fall, no decoration. What was left:

1. The moved-scores chart cut off its longest reason at the right edge: "you caught two things
   the agent misse" (bug #250)
2. The same chart is drawn at 600 units in a ~450px column, so its labels are about 8.5px and its
   reasons 8px

Already fixed by earlier runs and visible here: the record's spacing on the 4px grid (`Prose`,
Findings run).

## What changed

- **Layout:** the column for the reasons right of the "4" tick is 216 units instead of 200, so
  the longest one fits with room to spare; the plot gets 16 units narrower (54 per score step
  instead of 58). Checked at 1440 and 375 wide: no text crosses the edge

`moved-scores.tsx` is used only here. The index's anchors (`#q1` … ) are untouched; the record's
tests pass unchanged.

## Left alone, on purpose

- **The red line for MCP:** the one score that fell, and the claim above it is about that fall.
  `--destructive` marks a bad change, which is what it is for
- **"the 49 job ads's highest":** the stored text uses "the 49 job ads" as one name across the
  record and Moves; changing the possessive in one place would make it inconsistent
- **Lower-case quoted answers and "THIN" in capitals:** your words verbatim, and the scorer's
  own emphasis
- **The rule at the end of the stored preamble, just above the index box:** it belongs to the
  stored text

## Suggestions

- **Readable labels on the moved-scores chart:** drawing it at its column width like the
  Scorecard's dumbbell would need the reasons to move under each line (there is no room for a
  216-unit column at 450px). That changes the chart's layout, so it is left for you

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the chart), `story-wide.html` (title, index and chart)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Layout). The plot's new
  coordinates are shown by narrowing it in place (a CSS `scaleX` of 216/232) and sliding the
  reasons left; in the code the dots are redrawn, not squeezed
