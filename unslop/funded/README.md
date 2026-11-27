# Unslop: `/funded`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

## Audit

Grayscale, hairline cards, round as quiet text (not a pill), no emoji, hype or motion. What was
left:

1. The lede called the 36 companies with no design role "the interesting half". They are 36 of
   56, not half, and the em dash clause repeated what the section below says
2. Raise dates in the stored form, `2026-11`, on all 56 cards, while the lede above them already
   says "Jun and Nov 2026"
3. Card links `careers` and `source` in lowercase, against sentence case everywhere else
4. Counts in the lede and section headings written raw instead of through `count()`

## What changed

- **Copy:** lede → "56 companies that raised a round between Jun and Nov 2026. The 36 with no
  design role posted are where a founding-designer conversation can start." Two lines instead of
  three
- **Type:** card dates `2026-11` → `Nov 2026`, through a new `monthLabel()` in `src/lib/labels.ts`
  (with a test), so the dates and the lede use one format
- **Copy:** `careers` / `source` → `Careers` / `Source`
- **Details:** lede and section counts through `count()` (no visible change at these sizes)

## Left alone, on purpose

- **The two-column card grid:** 56 equal cards is a lot of one shape, but each card holds
  different text and this is a reading list, not a dashboard
- **`led by` and `4 people`:** lowercase meta inside a line, which reads as a phrase, not a label
- **`page-header.tsx`:** not touched; the lede fix was copy only

## Suggestions

- **A table view:** 56 cards run to 5,400px. A ruled table (company, round, amount, month, HQ,
  lead) with the description on hover or in a panel would fit the ledger direction and show about
  20 rows a screen. A layout change, so it is your call
- **Team size through `plural()`:** `team_size` is typed as a string but stored as a number; none
  is 1 today, so "1 people" cannot show yet

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the lede and the left column), `story-wide.html` (lede and the
  first three card rows)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Type and copy)
