# Unslop: `/skill-analysis/method`

**Date:** 2026-11-26 · **Mode:** polish, no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

This is the Skill Reference tab's Method, not the `/method` page under Others.

## Audit

A claim with a black rule, two corrections, and the pipeline notes beside them. No chart, no
colour, no decoration, nothing off the grid. One thing was wrong:

1. '"AI" was misread as "Al" in 48 of 57 files' showed two identical words: in the app's sans a
   capital I and a lower-case l look the same, so the OCR finding read as nonsense (bug #256)

Already fixed by earlier runs and visible here: the stored text's spacing on the 4px grid
(`Prose`, Findings run).

## What changed

- **Copy:** both spellings in `<code>`, where the mono face tells them apart, and "(lower-case L)"
  after the second for anyone hearing it read aloud. Edited in `pipeline-notes.html`

## Left alone, on purpose

- **The open disclosure ("What the pipeline had to solve"):** it is a `<details>` that starts
  open. It still collapses when its heading is clicked, with no marker saying so, but it is a
  working control, not decoration
- **"57 screenshots" twice** (in the claim and beside the notes' heading): each reads on its own
- **"I said…" in the corrections:** the analysis speaking about its own mistakes

## Suggestions

- **Two pages called Method:** this one (how the skill analysis was built) and `/method` under
  Others. Naming this tab "How it was built" would tell them apart in the sidebar and the tab
  bar; left as is, per the brief
- **The disclosure:** either show a chevron so it reads as one, or make it a plain section now
  that it has its own column

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the pipeline notes), `story-wide.html` (the whole first screen)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Copy). The swap changes the
  words; the mono face shows in the after screenshots
