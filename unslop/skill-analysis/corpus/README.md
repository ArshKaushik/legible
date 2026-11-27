# Unslop: `/skill-analysis/corpus`

**Date:** 2026-11-26 · **Mode:** polish, light slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab is labelled Corpus; the page title is "The corpus".

## Audit

The 49 job descriptions as one sortable table under six filters and a search, the cluster key
above it, and the stored write-up below. Hairline table, muted secondary columns, tabular comp
bands, no pills. What was left:

1. The Seniority column and its filter printed the stored codes: "unspecified", "mid, 3 yrs"
   (bug #251)
2. Every other value started lower case: "series A–B", "devtools", "prototypes in code", "live",
   the filters' "all" and the search's "company or role". The rest of the app writes values in
   sentence case (DESIGN.md › Copy)

Already fixed by earlier runs and visible here: the filter selects at 28px, level with the
search (Social pass, bug #242); the write-up's spacing on the 4px grid (`Prose`, Findings run).

## What changed

- **Copy:** Seniority goes through `seniorityLabel()` from `labels.ts`, so "unspecified" reads
  "Not stated" and "mid" reads "Mid", in the cells and the filter
- **Copy:** the table's own label map (`LBL` in `skill-analysis-corpus.ts`) is in sentence case:
  "Series A–B", "Devtools", "Prototypes in code", "Live", "Closed", "Unverified"; the filters
  read "All" and the search "Company or role"

Sorting still runs on the stored codes, so the order did not change ("Not stated" still sorts
last). `lbl()` is used only by this table; its unit test and the table's search tests were
updated for the new casing.

## Left alone, on purpose

- **The cluster key ("A PD no code expectation, 15"):** the cluster names are stored keys shared
  with the Market chart; renaming them belongs to that data, not this page
- **"SENIOR PRODUCT DESIGNER (BEN DIGITAL)":** the job ad's own title, verbatim
- **"Arch" for archetype:** a narrow letter column; the full word is the first filter's label
- **Lower-case values in the stored write-up's tables** ("none", "reads code"): stored text

## Suggestions

- **Name the clusters in words people use:** "PD" in four of the six names is shorthand for
  product designer. Writing it out in the stored cluster keys would fix this key and the Market
  chart together

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the filters and first rows), `story-wide.html` (title, filters
  and table)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Copy). The video changes the
  first two rows and one filter (eight swaps at most); the after screenshots show every row
