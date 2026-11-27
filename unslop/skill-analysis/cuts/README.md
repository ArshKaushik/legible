# Unslop: `/skill-analysis/cuts`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab is labelled Cuts; the page title is "Cut on market relevance".

## Audit

The demand chart (five bars, then two skills that no job ad requires), the stored cut table
under it, and the nine cuts with their reasons beside them. Quiet, one ink, hairline rows. What
was left:

1. The two zero-demand rows in `--destructive` red at weight 600, the only colour on the page.
   They are the finding, not an error, and DESIGN.md › Colour keeps red for status (bug #254,
   the same call as the Calendar's reweight line, #248)
2. The kill list beside the chart called the user "he" ("He has three", "His own named cut")
   and wrote "JDs", while the stored table under the chart says "You have three" and "job ads"
   (bug #255)

Already fixed by earlier runs and visible here: the stored table's spacing on the 4px grid
(`Prose`, Findings run).

## What changed

- **Color:** the zero rows, their stop lines and "zero of 49" in foreground ink at 500. They
  still stand apart: a short line instead of a bar, and the words "zero of 49"
- **Copy:** the kill list reads "You have three", "Your own named cut" and "0 of 49 job ads".
  The stored data is a git-ignored, one-time extraction from a file outside the repo, so the
  wording is fixed where the page renders it (`addressed()` in `cuts/page.tsx`)

`demand-chart.tsx` is used only here; its width cap (audit 31) stays, since the chart already
draws close to its 620-unit size in the reading column.

## Left alone, on purpose

- **"corpus" in two reasons:** it is the name of the Corpus page these numbers come from
- **Bookmark numbers (#23, #13, #26):** they point to entries in the user's own bookmark list

## Suggestions

- **The nine cuts are listed twice:** once beside the chart with short reasons, once in the
  stored table under it with long ones. Keeping one (the table, which has the evidence) and
  putting the chart's note beside it would halve the page. That removes content, so it is your
  call

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the chart), `story-wide.html` (title, chart and kill list)
- `story.mp4` (about 4.5 seconds, one step: Color), `story-wide.mp4` (about 6 seconds, two
  steps: Color, Copy)
