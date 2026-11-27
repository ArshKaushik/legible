# Unslop: `/skill-analysis/moves`

**Date:** 2026-11-26 · **Mode:** polish, light slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

## Audit

The title, a two-line claim, the hours track (the first two moves filled black, the rest
outlined) and six cards that open. The chrome is quiet. The two blocks of stored HTML were not:

1. The artifacts table under the cards rendered with browser defaults: centred bold headers, no
   rules between rows, 8px between columns, "40-60" broken over two lines, 700 weight labels
2. Inside each card the same: a centred "Field" header, 700 weight bold, no rules. The cards ask
   for a `longform` class that is defined nowhere, so only a few one-off modifiers applied (bug
   #245)
3. "36–36 hrs" on M6, in the card header and the track's table view

## What changed

- **Type and rules:** both fragments now go through `Prose`, the renderer every other Skill page
  uses for stored HTML: hairline rows, left-aligned 500 headers, 600 for bold, inline code as a
  chip. The cards keep their own label column (160px, foreground, 14px text). The artifacts
  table keeps the full width, its paragraphs the reading width, and Hours no longer wraps
- **Copy:** hours through `range()` (added on the Queue run): "36 hrs"

Shared pieces: `prose.tsx` itself is unchanged; this page now uses it. `move-track.tsx` is used
only here.

## Left alone, on purpose

- **The track drawn at a fixed 720 wide and centred:** its text is sized in SVG units, so
  stretching it would scale the labels with it
- **The cards ordered by move (M1, M2, M3…) but numbered by queue position (1, 2, 5…):** that is
  the content's own pairing, and the number is the point
- **The artifacts table's 12px cells:** `Prose` sets every stored table at 12px on all Skill
  pages; changing it here alone would split the style

## Suggestions

- **Queue order for the cards:** read across, the numbers go 1, 2, 5, 3, 4, 6. Listing the cards in
  queue order would make the grid read 1 to 6
- **Track annotation:** "half the problem closes here — 18 hours" in 600 weight is the loudest
  text on the page after the title; 500 would be enough

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the cards and the artifacts table), `story-wide.html` (the track to
  the end)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Type and rules). The cards'
  insides are not in the video: the snapshot has them closed. "36–36" is marked, not swapped
