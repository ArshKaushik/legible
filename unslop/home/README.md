# Unslop: `/` (Home)

**Date:** 2026-11-26 · **Mode:** polish, close to no slop · **Direction:** the app-wide one
(see [the index](../README.md#direction))

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

## Audit

Grayscale, one large figure (open roles), hairline cards, no emoji, hype or looping motion.
What was left:

1. "M1 Labelling pass · 72 days over": "over" reads like a count, not a deadline
2. Social card "Week 1: 0 of 768 design roles ask for automated testing": the week's post title
   read like a statistic
3. Three figure sizes on one screen (48, 30, 24px): Pipeline's figure sat between the hero figure
   and every other card's

## What changed

- **Copy:** "days over" → "days overdue", in `overview.ts` and `skill-analysis-dates.ts`, so the
  Home attention list and every Skill page say it the same way; "Week 1:" → "Week 1 post:"
- **Type:** Pipeline's figure 30 → 24px, so the page has two figure sizes: the open-roles hero
  and the rest (shows once a role has a status)

## Left alone, on purpose

- **"Research" band:** the sidebar no longer has a Research section (its pages moved under Job),
  but the word still describes the three cards. Renaming it is a call for you.
- **Equal Plan cards:** two equal halves, but with different content and a joined Research row
  below, so the grid already has a rhythm.

## Files

- `original.html`, `original.live.png`: snapshot of the screen before the run
- `story.html` (square crop on the Skill Analysis card), `story-wide.html` (Apply to Research)
- `story.mp4`, `story-wide.mp4`: about 4.5 seconds each, one step (Copy)
