# Unslop: `/social/books`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab strip was fixed on [`/social/start`](../start/README.md) and the idea panel on
[`/social/ideas`](../ideas/README.md).

## Audit

Four figures, prose beside the rule and the post template, then five book cards with a chapter
grid each. Grayscale, hairline cards, no emoji or pills. What was left:

1. "Chapter count is a starting guess, correct it if the book disagrees." printed under all five
   cards, the same sentence five times
2. A figure caption written as two sentences with a full stop: "the newest one. Every book here
   predates language models."
3. Two spacing values off the 4px grid in each card: 10px above the chapter grid, 6px below it

## What changed

- **Spacing:** 12px above the chapter grid, 8px below it
- **Copy:** the chapter-count note is said once, under "Reading order"; each card keeps
  "0 of 14 posted". The caption reads "the newest one, so every book here predates language
  models"

## Left alone, on purpose

- **AGENTIVE and AGENTIC in capitals:** they are in the book notes themselves, and the capitals
  carry the point (the word moved)
- **The post template in mono:** it is a fill-in shape to copy, and mono says so
- **The chapter buttons:** checked only by reading the code, not clicked; they write to
  `database/state.json`

## Suggestions

- **Empty left column:** at 1440 the prose ends about 300px before the template beside it does,
  leaving a gap above "Reading order". Moving "Why this closes a real gap" to sit under the
  template, or the template under the prose, would close it
- **Fact component:** `/social/start` and this page each define the same `Fact`; one shared copy
  would keep them from drifting

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the first card), `story-wide.html` (Reading order, first four
  cards)
- `story.mp4`, `story-wide.mp4`: about 6 seconds each, two steps (Spacing, Type and copy). The new
  line under "Reading order" is not in the video, and the caption change sits above both crops
