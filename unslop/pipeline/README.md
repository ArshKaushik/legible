# Unslop: `/pipeline`

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

Nothing is tracked yet, so the page shows its empty state. The grouped tables were read in code,
not on screen.

## Audit

Grayscale, one line icon, no emoji, hype, pills beyond the status badge, or looping motion.
What was left:

1. The lede explained the build: "In pipeline order, not alphabetical — so the page reads as a
   funnel." It is a code comment's reasoning, and it ran the lede to two lines
2. The empty state's three sentences were 12px (the stock `EmptyDescription`); DESIGN.md keeps
   12px for meta and full sentences at 14px or more
3. Group counts were written by hand (`rows.length` and a ternary) instead of `plural()`, so they
   would lose the thousands separator the rest of the app uses

## What changed

- **Copy:** lede → "Every role you have touched, grouped by stage. Untouched roles stay on the
  board." One line at 1440px
- **Type:** empty-state description 12 → 14px (`text-sm/relaxed`), set on this page only
- **Details:** group counts go through `plural()` (not visible until a role has a status)

## Left alone, on purpose

- **"The board":** the sidebar says Open roles, but "the board" is how Home, Companies and
  Method name it too, so it stays
- **`database/state.json` in the empty state:** an implementation detail, but true and useful on
  a tool that runs on one machine

## Suggestions

- **Empty description at 14px everywhere:** the same 12px sentences sit in every `Empty` in the
  app. The fix belongs in `src/components/ui/empty.tsx` (a stock shadcn file), so it is your call
- **Empty box height:** `min-h-[60vh]` leaves a tall dashed box around three lines. A shorter box
  (about 320px), or the funnel's stages listed as empty rows, would say more

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the header and empty state), `story-wide.html` (the whole content area)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Type and copy)
