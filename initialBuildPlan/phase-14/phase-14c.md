# Phase 14c — Book track: the chapter grid

**Depends on:** 14a · **Unlocks:** —
**Estimate:** 20–40K tokens · 10–20 min
**Run with:** `/model sonnet` · `/effort medium`

## Goal

Five books, each with a row of chapter-number toggle buttons, wired to state that survives a
reload. This sub-phase touches neither the idea list nor its panel, so it can run in parallel with
14b.

## Build

**`src/app/social/books/page.tsx`** — `viewBooks` (`social.html:1101–1183`):

- Four stat tiles from `book_facts`: `n`, `newest`, `2026 - oldest` (years old, computed — verify
  `2026` isn't meant to be `new Date().getFullYear()` before hardcoding it; the prototype's own
  literal `2026` is itself now a date-drift risk worth flagging rather than reproducing silently),
  `chapters` total.
- One `warn`-style callout (the "every post disagrees with something" rule) and two prose
  paragraphs — static text, not data-bound; can live inline or in the same `content/social/`
  location 14a set up for `viewPlay`.
- Per-book cards, in `bk.order` order: title, sub/author/year/pub/years-old line, `why`, `angle`
  (as a blockquote-styled callout, matching the prototype's left-border treatment), `look_for`.
- The chapter grid: `bk.chapters` buttons numbered 1..N, each toggling `state.chapters[bk.id][n]`
  via `chapter.set` (`patch.ts:47` — already built, no changes needed). Each button's `title`
  attribute states "Chapter N, posted" / "Chapter N, not posted" (`social.html:1154`) — carry this
  forward as `aria-pressed` plus a visible label, not `title` alone, since the phase 13
  accessibility sweep already established that a bare `title` attribute is not an accessible name
  shadcn's own components rely on.
- A running count: "N of `bk.chapters` posted" (`social.html:1165`).

## Done means

Toggling a chapter button persists through `chapter.set`, matches the count line, and — same
cross-browser proof as every other status control in this app — survives opening the route in a
different browser.

## Verify

```bash
pnpm exec vitest run src/app/social/books
pnpm exec tsc --noEmit
```
