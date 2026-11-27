# Unslop: `/skill-analysis/findings`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

## Audit

A claim with a black rule, five numbered findings as reading text, and two figures beside them
that stay in view: the waffle (12 black squares, 6 hollow) and the 2×2 with one shaded corner.
One accent per figure, grayscale, no decoration. What was left:

1. Reading text off the 4px grid: 14px under each paragraph and list, 10px under each heading
   (6px under smaller ones). This is `Prose`, shared by every Skill page with stored text
2. All four labels in the 2×2 at weight 600, so the corner the chart is about was the same
   weight as the three it is not
3. The waffle's legend at 600, against 400 for its other half

## What changed

- **Spacing:** `Prose` paragraphs and lists 16px apart, `h2` 12px above its text, `h4`/`h5` 8px,
  list items 4px
- **Type:** the 2×2's three plain corners drop to 500 and the shaded one keeps 600; the waffle
  legend is 500, told apart by colour

Shared pieces: `prose.tsx` renders the stored text on Moves, Findings, Diagnosis, Channels,
Calendar and five Reference pages (Scorecard, Corpus, Market, Cuts, Method), so
they all get the new spacing; nothing else in it changed. `two-by-two.tsx` and `gap-waffle.tsx`
are used only here.

## Left alone, on purpose

- **The bold sentences in the findings:** they are the stored text's own emphasis, and each one
  is the sentence to remember
- **"Software Engineer" in italics:** it quotes a job title, not emphasis
- **The ■ and □ in the waffle legend:** they are the legend's key, the same shapes as the squares

## Suggestions

- **Fewer bold runs:** finding 1 has four bold phrases in three paragraphs. One per finding would
  let the eye land once
- **The 2×2's table view** names its corners differently from the chart ("You can do it. Nobody
  can tell." vs "12 skills here"). The table's names are the Scorecard's, so the chart could use
  them too

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the first findings), `story-wide.html` (title, findings and both
  figures)
- `story.mp4`, `story-wide.mp4`: about 5 seconds each, two steps (Spacing, Type)
