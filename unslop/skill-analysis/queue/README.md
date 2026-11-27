# Unslop: `/skill-analysis/queue`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

## Audit

Three figures with a progress bar, then the six moves in a sortable ruled table. Black only on
the bar's fill; no pills, emoji or glow. What was left:

1. The hairline under the figures stopped at 672px, the figures' own cap, while the table under
   it runs the full width. It read as a line that ran out
2. Ranges with equal ends printed both: "36–36" hours on M6, and "0–0" hours done before
   anything is ticked
3. "ongoing" in lower case in the Deadline column, where every other cell starts with a capital
   or a number

## What changed

- **Layout:** the figures keep their 672px cap (audit 31 lists this stat row as an exception);
  the hairline under them moves to a full-width wrapper
- **Type and copy:** a new `range()` in `src/lib/labels.ts` prints "36" and "0" when both ends
  match and adds thousands separators; used for hours, hours done and remaining, and the
  cumulative column. "Ongoing" in sentence case

Shared pieces: `queue-compact.tsx` (the three-row table on Now) gets the same `range()` and
"Ongoing". `range()` is picked up by Moves in its own run. Tests updated for the new copy; one
test added for `range()`.

## Left alone, on purpose

- **"B legibility", "A capability", "A + B":** the letters are the analysis's own type names,
  used in the Diagnosis prose
- **The 6px progress bar with round ends:** a single goal, drawn as a progress bar, which is the
  right form
- **The `w-[32%]` and `w-[20%]` column widths:** documented in place, they stop the table
  running past 1440px

## Suggestions

- **Let the bar run the full width:** the figures need their cap, the bar does not. A bar as wide
  as the table would read as "of the whole queue" at a glance

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the figures and the right of the table), `story-wide.html` (title
  to the paragraph)
- `story.mp4`, `story-wide.mp4`: about 6 seconds each, two steps (Layout, Type and copy). The
  "36" and "0" changes are only marked in the video: those values are split across three text
  nodes, so the swap could not collapse them cleanly
