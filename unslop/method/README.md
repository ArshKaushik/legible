# Unslop: `/method`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

This is the Others page on how the job board was built, not the Skill Reference tab's Method.

## Audit

Six plain figures, one bar chart in one grey, ruled sections, no emoji, hype or motion. What was
left:

1. The platform chart and its table showed stored codes: `ashby`, `corpus`, `smartrecruiters`
   (DESIGN.md › Copy, bug #258)
2. The chart's note said "The 23 corpus rows", while the bar beside it says 34 (bug #257)
3. "Two companies could not be harvested", but the second one, Tractian, says "Reached… it is in
   the list". The count was also typed in by hand (bug #257)
4. Both companies had a red `--destructive` rule, though they are a finding, not a failure, and
   one was reached (DESIGN.md › Colour)
5. The harvest date printed as the stored `2026-11-25`

## What changed

- **Color:** the rule beside each company is the neutral border, the ledger's hairline at 2px
- **Copy:** `PlatformBars` and its table label every platform through `platformLabel()`
  (Ashby, SmartRecruiters, Saved job ad). The note takes the count from the data: "The 34 saved
  job ads were captured by hand…". The lede reads "The 2 companies below have no public
  job-board API. They are named here with what happened rather than left out…", with the count
  and verb from `plural()` and `noun()`
- **Type:** the harvest date through `longDate()`: 25 Nov 2026. Page counts use the shared
  `count()` instead of a local `toLocaleString`

`platform-bars.tsx` is shared with `/system`, which renders the same chart; it gets the labels
too and is checked in that run.

## Left alone, on purpose

- **The empty column under "How a role gets here":** the text is short beside a tall chart. A
  layout change, so a suggestion
- **The 6px gap under each figure (`mt-1.5`):** a 2px step inside a small block, allowed
- **Em dashes in the prose:** the analysis's own voice, used sparingly

## Suggestions

- **Fill the left column:** move "Freshness" up under "How a role gets here", so the chart's
  height has text beside it and the pair below becomes two blocks, not three
- **Two pages called Method:** naming this one "How the board was built" would tell it apart from
  the Skill tab. Left as is, per the brief

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the chart and its note), `story-wide.html` (the first screen
  below the figures)
- `story.mp4`, `story-wide.mp4`: about 5.7 seconds each, two steps (Color, Copy). The chart's
  labels are SVG text, so the story crossfades a second label set instead of a text swap. The
  wide video changes the lede's first sentence only
