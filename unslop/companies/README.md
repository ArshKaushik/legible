# Unslop: `/companies`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

## Audit

A plain ruled table, hairline borders, tier as text (not a pill), roles right-aligned in tabular
figures. What was left:

1. Stage showed stored codes for the 34 researched companies: `late-stage`, `series-b`, `public`
   (DESIGN.md: stored codes never reach the screen)
2. Team sizes without a thousands separator: `7000`, `2400`
3. The Tier cell was 14px in rows where every other cell is 12px, so it was the largest text in
   the table and set the row height (37px instead of 33)
4. Lede counts written raw instead of through `count()`

## What changed

- **Copy:** Stage goes through `roundLabel()`, which gains `late-stage` → Late stage, `public` →
  Public and `growth` → Growth (the Series rounds were already there)
- **Type:** team sizes through a new `teamSize()` in `src/lib/labels.ts`: `7,000`, `~30` kept as
  it is, text left alone. Both helpers have tests
- **Type:** Tier at the table's own 12px; "Researched" keeps its weight. Rows are 33px, so about
  two more rows fit on the first screen
- **Details:** lede counts through `count()`

`roundLabel()` is shared with `/funded`; the new entries are stages that never appear as a round
there, so `/funded` is unchanged. The role panel's Company tab on `/jobs` printed the same raw stage
and team size, so `company-tab.tsx` now uses the same two helpers. `page-header.tsx` was not
touched.

## Left alone, on purpose

- **Team left-aligned:** one value is a sentence ("~6 (YC profile; hiring after the Series A)"),
  so the column is not purely numbers
- **The em dashes for missing values:** 189 of 284 rows have no team or stage. A dash per empty
  cell is the ledger convention

## Suggestions

- **Researched first or a filter:** the 34 researched companies hold nearly all the detail but sit
  scattered by role count. A Tier sort or a "Researched only" toggle would put them together
- **Wide empty Team column:** with most cells empty, Team could give its width to What they build

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on Stage, Team and Tier), `story-wide.html` (header and the first rows)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Type and copy)
