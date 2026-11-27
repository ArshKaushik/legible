# Unslop: `/social/play`

**Date:** 2026-11-26 · **Mode:** polish, no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab strip was fixed on [`/social/start`](../start/README.md).

## Audit

A reading page: how to cut one idea for two platforms, two short sections, and beside them the
"Do not post" list and a caveat. Grayscale, no emoji, no pills, no motion, copy plain and
specific. No slop. One thing read wrong:

1. The three platform rules (LinkedIn, X, Both) were set in muted grey. They are the page's
   main instructions, yet they were the faintest body text on it, fainter than the side list

## What changed

- **Color:** the rules use the primary text colour, like every other paragraph on the page; the
  platform names keep weight 500 to lead each line

## Left alone, on purpose

- **"/writing" as plain text:** it names a route on the portfolio, not a link in this app
- **Run-in leads ending in a period** ("Engagement bait."): they start a sentence

## Suggestions

- **Empty space under the left column:** at 1440 the prose ends about 90px above the caveat
  beside it. Nothing to fix now; if the page grows, the caveat could move under the prose

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the platform rules), `story-wide.html` (title and both columns)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Color)
