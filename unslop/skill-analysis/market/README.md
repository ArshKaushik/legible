# Unslop: `/skill-analysis/market`

**Date:** 2026-11-26 · **Mode:** polish, light slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab is labelled Market; the page title is "What the corpus screens on".

## Audit

The 34-row demand chart on the left (solid for required, outline for any mention), the six
clusters and the stored write-up on the right. One ink, muted grid, tabular figures. What was
left:

1. The cluster chart cut off every count and share at its right edge (bug #253)
2. The demand chart was drawn at 482 units and stretched to 672px, so skill names rendered at
   16px and percentages at 15px, larger than the 14px group headings above them
3. The zero line started lower case: "automated testing and CI/CD & deployment are at zero"
4. The stored write-up's grammar was broken by an old word swap: "Things visible only across the
   whole job ads", "this job ads cannot show change", "This job ads is 47 full-time…" (bug #252)

Already fixed by earlier runs and visible here: the write-up's spacing on the 4px grid (`Prose`,
Findings run).

## What changed

- **Layout:** the cluster chart's bar track is 196 units instead of 260, so the count and share
  fit inside the drawing
- **Layout and type:** the demand chart draws at its measured width up to its `max-w-2xl` cap
  (`useDrawWidth`, never under 482); the extra width goes to the bars, and labels keep their
  11.5px. Below 482 it scales down as before. Its audit 31 exception now reads "measured SVG,
  capped", with the reason for keeping the cap
- **Copy:** the zero line starts with a capital
- **Copy:** the "job ads" grammar fixed where it broke: "all the job ads", "these job ads cannot
  show", "These job ads are 47…", "the 49 job ads are unambiguous". The same slip sat in other
  stored text, so it is fixed there too: Diagnosis's Type C table ("Most of the 49 job ads are
  silent"), two lines of the Elicitation record, and `categories.json` ("you clear", "Where you
  stand"; no page shows it today). The record's length test moves from 21972 to 21971

`freq-chart.tsx` and `cluster-chart.tsx` are used only here. The demand chart became a client
component for the measurement; it renders at 482 on the server and widens on hydration.

## Left alone, on purpose

- **Lower-case group and skill names in the demand chart** ("design craft", "prototyping"):
  stored names, written the same way in every chart in the app
- **The cluster names with "PD":** stored keys shared with the Corpus page (see its README)
- **The two charts' heights:** the demand chart is the page's main chart and the clusters a
  smaller one beside it, which is the right order

## Suggestions

- **"hard" and "any" over the first group only:** the column heads scroll away after the first
  of nine groups. A sticky head, or the legend sentence moved above the chart, would keep the
  key in view

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the clusters and the zero line), `story-wide.html` (title and
  both charts)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Layout and copy). The cluster
  fix morphs exactly (bars narrow, numbers slide in); the demand chart's new width cannot be
  morphed (its viewBox changes), so the video shrinks its labels to their new rendered size in
  place and the bars keep their old length
