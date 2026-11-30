# Unslop: `/social/weeks`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

The tab strip was fixed on [`/social/start`](../start/README.md) and the idea panel, which the
post titles here open, on [`/social/ideas`](../ideas/README.md).

## Audit

Twelve ruled rows in two columns: the move, two post links, a checkpoint, then a shipped button
and a result field. Already a ledger. What was left:

1. The shipped button was 24px tall (`size="sm"`) beside a 28px result field
2. "mark shipped" / "shipped" and the placeholder "what it did, in your own words" in lower case
3. "0 of 12 weeks recorded" built by hand, not with `count()`/`plural()`

## What changed

- **Spacing:** the button uses the default 28px size, so it and the field share one height
- **Copy:** "Mark shipped" / "Shipped", placeholder "What it did, in your own words"
- **Details:** the count through `count()`/`plural()`

Tests updated for the new button copy. Nothing was clicked or typed during the checks; both
controls write to `database/state.json`.

## Left alone, on purpose

- **The empty band under some rows:** each grid row takes the height of its taller week (week 2's
  title wraps), so week 1 has space under its controls. It keeps the rules across both columns
  level
- **"Substantial:" and "Light:" at weight 500:** they are run-in labels and the only thing that
  separates the two posts

## Suggestions

- **Check week labels:** "M1 labelling pass" and the like use milestone codes from the plan. A
  hover or a link to the milestone would help someone who does not know them by heart

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the left column), `story-wide.html` (title and the first six
  weeks)
- `story.mp4`, `story-wide.mp4`: about 6 seconds each, two steps (Spacing, Type and copy). The
  placeholder change is not in the video: a placeholder is an attribute, not text the story can
  roll
