# Unslop: `/social/start`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

## Audit

A reading page: four figures, three short sections and a caveat with a left rule. Grayscale, no
emoji, no pills, no hype, no looping motion. What was left:

1. The Social tab strip started 12px right of the page title: each tab had `px-3`, so "Start here"
   sat at 250px while the title and everything under it start at 238px. The active underline also
   ran 12px past its label on both sides
2. "2-3h" used a hyphen for a range

## What changed

- **Spacing:** tabs lose their side padding and the strip's gap goes from 4 to 28px, so the gaps
  between labels look the same as before, the first label starts on the page edge and the
  underline is as wide as its label
- **Copy:** "2-3h" → "2–3h"

The tab strip is `src/components/social/social-nav.tsx`, shared by all five Social pages, so this
fix shows on each of them. The Skill pages' tab strip (`skill-analysis-nav.tsx`) is built to match
it and had the same 12px offset, so it got the same two classes; checked on
`/skill-analysis/gaps`.

## Left alone, on purpose

- **The figure captions at 12px:** they are captions under figures (meta), not body text, even
  though the first one wraps to two lines
- **Bold run-in leads ending in a period** ("Artifact production."): they start a paragraph, so
  the period belongs

## Suggestions

- **The active tab switches to weight 500:** labels after it shift by a pixel or two when you
  change tab. Colour and the underline already mark it; dropping the weight change would keep
  the strip still

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the tab strip and title), `story-wide.html` (tabs, figures and
  the first sections)
- `story.mp4`, `story-wide.mp4`: about 6 seconds each, two steps (Spacing, Type and copy)
