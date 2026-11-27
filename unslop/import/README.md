# Unslop: `/import`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The page that resolves imported records from `database/import-pending.json`. There is no such
file on this machine, so the screen shows its empty state; the question cards were audited from
the source and the tests. No button was clicked and `database/` is unchanged.

## Audit

The empty state is the stock shadcn `Empty`, quiet and grayscale. What was left:

1. Its description is full sentences at 12px (the stock `text-xs`), same as `/pipeline` had (#236)
2. The command `pnpm import:legacy --write ~/Downloads/ls-export-*.json` broke over three lines,
   one of them mid-word at `ls-export-` (bug #263)

In the states the current data does not show (bug #262):

3. Stored codes on the question cards: workplace (`hybrid`), liveness (`closed`), staleness
   (`very-stale`), and the status in the fan-out note (`"save-later" is a claim…`)
4. Dates as stored, as the test fixture shows: `posted 2026-08-20`; the applied date the same
5. "All N record(s) … have been resolved" in the finished state, and counts without `count()`,
   here and in the page lede
6. Meta labels in lower case: "what you recorded", "no note", "location not stated", "no longer
   in the harvest"

## What changed

- **Type:** both empty-state descriptions at `text-sm/relaxed`, as on `/pipeline`. The command
  stays on one line from the `sm` breakpoint up, so it reads as one thing to copy; on a phone it
  may still wrap rather than overflow
- **Copy:** workplace, liveness and staleness through `workplaceLabel()`, `liveLabel()` and
  `stalenessLabel()`; the fan-out note uses the status's own label ("save for later"); dates
  through `longDate()` ("Posted 20 Aug 2026"); "The 3 records the import could not place have
  been resolved" (for three) through `plural()` and `noun()`; every count through `count()`; sentence case
  on the card labels

The test that asserted `posted 2026-08-20` now asserts `Posted 20 Aug 2026`. The "Open the board"
and "How the data was built" links were fixed earlier this session (#221) and were not touched.

## Left alone, on purpose

- **The empty state's 50vh height and dashed border:** the same `Empty` as `/pipeline`
- **The question cards' `max-w-5xl` cap:** listed with its reason in the code (rows pair a short
  label with a button) and allowed by audit check 31
- **"— it was probably taken down"** and the other long explanations: they say why the only
  options are the ones offered

## Suggestions

- **Badges on the cards:** "2 candidates" / "No longer in the harvest" and the liveness tag are
  pills, which DESIGN.md keeps for job status. Muted text joined with " · " would match the rest
  of the app; not changed because these states cannot be checked on screen without a pending
  file
- **A sample pending file for the screenshots:** a fixture under `database/` (git-ignored) would
  let the next pass see the question cards without touching real state

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the empty state), `story-wide.html` (the same, wider)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Type). Only the empty state
  is on screen, so the video shows the description growing to 14px and the command joining one
  line; the card fixes are in the code only
