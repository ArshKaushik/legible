# Unslop: `/social/ideas`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab strip was fixed on [`/social/start`](../start/README.md); this page shows it already
aligned.

## Audit

A filter bar, a count and 22 ideas grouped by pillar, flags as quiet text, no pills or emoji.
The idea panel (shared by every Social page) had more left than the page did:

1. The three selects in the filter bar were 24px tall next to a 28px search field, checkboxes
   and button, so their labels sat 4px lower than "Search". They ask for `h-7`, but the stock
   `size="sm"` height wins
2. Rows 6px apart, off the 4px grid
3. The count "22 of 22 ideas" was built by hand, not with `count()`/`plural()`
4. Panel: 384px wide, not the 512px its code asks for. Same cause as bug #235 on the role panel
5. Panel: the title was cut to about 25 characters ("0 of 768 design roles ask for au…")
   because the button sat beside it, and the button ran under the close cross
6. Panel: Platform printed the stored codes "linkedin, x"
7. Panel: "mark as posted" / "posted" in lower case; the character count had no separator

## What changed

- **Spacing:** selects drop `size="sm"` and use the default 28px, so every control in the bar is
  one height and the labels share a line; rows 8px apart
- **Copy:** Platform through a new `socialPlatformLabel()` in `src/lib/labels.ts` ("LinkedIn, X"),
  which the filter bar now uses too instead of its own map; button reads "Mark as posted" /
  "Posted"
- **Details:** the count, the character count and the limit through `count()`/`plural()`
- **Layout (panel):** the role panel's width rule, 30% of the window with a 320px floor (432px at
  1440); title on its own line with the button under it, as in the role panel

Shared pieces: the panel (`idea-sheet.tsx`) opens from every Social page, and the button
(`mark-posted-button.tsx`) is also on `/social/weeks`. The Skill page's corpus table
(`corpus-table.tsx`) had the same 24px select, so it lost `size="sm"` as well. Tests updated for
the new button copy; one test added for the label.

## Left alone, on purpose

- **One bordered box per idea:** a list of 22 boxes is heavier than a ruled list, but it is a
  layout call (see below)
- **Post titles ending in a period** ("78% mention AI. 16% mention accessibility."): they are the
  posts' own words
- **Weight 500 on times over 30 minutes:** it marks the long ones, which is the point

## Suggestions

- **Ruled rows instead of boxes:** hairlines between rows, no box per row, would read as a ledger
  and fit two or three more ideas on the first screen
- **The panel's slide:** the role panel opens with a 150ms fade; this one still has the stock
  200ms slide

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the filter bar and the first group), `story-wide.html` (title to
  the first group)
- `story.mp4`, `story-wide.mp4`: about 5 seconds each, one step (Spacing). The panel fixes are
  not in the video: the snapshot is the page with the panel closed
