# Unslop: `/skill-analysis/now`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab strip (`skill-analysis-nav.tsx`) was aligned with the Social tabs earlier in this pass
and is left as it is.

## Audit

A claim as the title, the 70/30 split as the moment (legibility on the one tinted surface),
three moves in a ruled table, the month's checkpoint and three figures. No emoji, glow or
pills. What was left:

1. The title ended with a period, the only one of the app's 27 page titles that does
2. "Mark it passed or missed on the Calendar view" named a tab that sits in another group
   (Analysis) without linking to it
3. The checkpoint box had 12px padding beside the 16px of the split and the table
4. Counts in the lede, the split and the three figures were written raw, not through
   `count()`/`plural()` (no visible change at these sizes)

## What changed

- **Spacing:** checkpoint box padding 12px → 16px, like the boxes beside it
- **Type and copy:** title without the period; the hint now reads "on the Calendar tab" with
  Calendar as a link to `/skill-analysis/plan`
- **Details:** lede, split and figures through `count()`/`plural()`

Shared pieces: `checkpoint-block.tsx` and `gap-split.tsx` are used only on this page.

## Left alone, on purpose

- **The em dash before each checkpoint item:** it is the ledger's list mark, used the same way
  in the Calendar's month rows
- **"73 days overdue" in grey:** the deadline is the fact, the overdue count is meta. Turning
  it red would put status colour on three rows out of three
- **6px under each figure (`mt-1.5`):** the same figure block on Social start, Books and Method
  uses it; changing it here alone would make them disagree

## Suggestions

- **The empty band under the table:** at 1440×900 the page ends at about 620px. The full queue's
  next three moves, greyed, would use it without adding a new kind of block

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the title's end and the checkpoint), `story-wide.html` (title to
  the table)
- `story.mp4`, `story-wide.mp4`: about 6 seconds each, two steps (Spacing, Type and copy). The
  link's underline is not in the video, only the new words
