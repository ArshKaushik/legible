# Unslop: `/system`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The design system page: every token, status badge and the priority ramp, rendered live. Its job
is to match the shipped code, so the audit checked each claim against the source.

## Audit

Ruled sections, plain tables, the real components, no decoration. The chrome was clean; three
claims and some labels were not:

1. "In the 789-row table these render icon-only", over a row captioned "icon-only, as rendered in
   the table". The table's status cell renders `StatusBadge` with its label; `showLabel={false}`
   is used by no page, only by this one and a test (bug #260)
2. "The one addition beyond the preset": `globals.css` now has two marked additions, `--success`
   and the motion tokens (bug #261)
3. Meta labels in lower case: "in colour", "greyscale", "icon-only…", and the priority lede
   opening "solid → …"
4. Priority counts through a local `toLocaleString` instead of `count()`

Already fixed by the `/method` run and visible in the before shots: the platform chart's labels
(Ashby, Saved job ad) through `platformLabel()` in the shared `platform-bars.tsx`.

## What changed

- **Copy:** the status lede says where the badges ship: "They render with their labels
  everywhere they ship: the 789-row table, the picker, the detail panel and the pipeline." The
  icon-only row is captioned "Icon only (`showLabel=false`): the compact form, not used on any
  page today". The section is "The colour addition beyond the preset", which is what its table
  measures
- **Type:** sentence case for "In colour", "Greyscale" and "Solid → tint+ring…"; the row count in
  the lede and the priority counts through `count()`

No tokens changed; `globals.css` was not touched.

## Left alone, on purpose

- **The icon-only badges:** they document a real variant of `StatusBadge`; only the claim about
  where it shows was wrong
- **Variant names in lower case** ("default", "outline") on the Badge and Button rows: they are
  the code's names, shown as such
- **Em dashes in section titles** ("Status — ten states"): the page's own register, readable

## Suggestions

- **A motion section:** the motion tokens (`--ease-out`, `--ease-in-out`) are the second addition
  and the only tokens the page does not show. A small table of the two curves would complete it
- **Drop the icon-only form** from `StatusBadge` if nothing will use it again, and this row with
  it
- **The Charts section:** its "Charts" heading sits over the figure's own rule, so two titles and
  two lines stack. The figure could stand without the section title

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the status and greyscale sections), `story-wide.html` (the same
  area, wider)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Type and copy). The section
  heading in item 2 sits below the first screen, so it is in neither the video nor the
  screenshots
