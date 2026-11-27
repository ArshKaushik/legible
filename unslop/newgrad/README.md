# Unslop: `/newgrad`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

## Audit

Grayscale, one icon set at one size, program and confidence as quiet text, the green check the
only colour and it carries status. What was left:

1. Verdicts shouted in capitals from the research text: "YES - open…", "Still NO…", "NO design…",
   "CHANGED: …", on 15 of 33 cards
2. The eligibility quote in italic
3. `source` link in lowercase
4. The verdict icon was `aria-hidden`, so on cards whose finding does not start with a verdict, a
   screen reader got no verdict at all
5. Lede counts written raw instead of through `count()`

## What changed

- **Copy:** a small `calm()` in the page lowers YES, NO and CHANGED as whole words ("Yes - open…",
  "Still no…", "Changed: …"). The stored research is not edited
- **Type:** eligibility quote set upright; the left rule already marks it as a quote
- **Copy:** `source` → `Source`, matching `/funded`
- **Details:** the icon is `role="img"` with a label (Eligible, Not eligible, Eligibility unclear);
  lede counts through `count()`

## Left alone, on purpose

- **"Benchmark req":** a short form, but it is the research's own term and fits the 8rem label
  column
- **The finding at reading width, the evidence at full width:** the evidence lines are long lists
  of ids and dates, so they use the width; the finding is a sentence and keeps the measure
- **`page-header.tsx`:** not touched

## Suggestions

- **Group by verdict:** the cards are already sorted eligible, unclear, not eligible. Three small
  headings with counts ("Eligible 5", …) would make that order visible. A structure change, so it
  is your call
- **Dense evidence:** the Evidence row holds ids, dates and counts in one run of text. Setting the
  ids in mono would make them scan, but it changes how the research reads

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the first card), `story-wide.html` (header and first two cards)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Type and copy)
