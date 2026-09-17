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

---

## Built — annotations against the spec

Done. Gates: `typecheck 0 · lint 0 (4 known incompatible-library warnings, pre-existing) ·
test 648/648 · audit 13/13 · build 0`.

### One thing the spec's own draft missed: "The shape of one post"

`viewBooks` has a whole closing section — a monospace draft-shape template (claim, agreement,
disagreement, consequence) plus a one-line note — that this spec's "Build" bullets never mentioned
(`social.html:1169–1182`). Read the prototype function in full rather than trusting the spec's own
summary of it; built as a `<pre>` block, matching the prototype's own use of a monospace class for
it.

### The `content/social/` question, answered the same way 14a answered it

No `database/content/` folder — the "rule" callout and the two prose sections are plain JSX in
`books/page.tsx`, extending the same precedent 14a already set (and this spec's own text already
offered as an option: "can live inline"). The shared `Caveat` component (built in 14a for
`/social/start` and `/social/play`) is reused here for "The rule." callout rather than a third
copy of the same left-border-plus-bold-lead-in pattern.

### `2026` verified, not reproduced

Anchored to `new Date(meta.as_of).getFullYear()` rather than the literal `2026` or
`new Date().getFullYear()` — `meta.as_of` is `"2026-09-10"`, the fixed date every other figure on
this page (and the rest of the harvest) is framed against. The spec's own flag on this was correct
to raise.

### Store extension, following 14b's own pattern exactly

`use-status-store.tsx` gained `setChapter`/`useChapters`/`useSetChapter`, the same shape as 14b's
`setPosted`/`usePosted`/`useSetPosted` — one more patch kind on the one existing provider, not a
new store. `useChapters` returns a shared module-level empty-object constant for "never touched"
rather than allocating a fresh `{}` per call, so it is a stable dependency-array value.

### Accessible name fix, not just the toggle state

The prototype's own `title` attribute ("Chapter 3, posted") is exactly the kind of gap phase 13b's
axe sweep already found and fixed elsewhere (bug #131 — a label with nothing wired to the control).
Each button gets `aria-pressed` (state) and an `aria-label` ("Chapter 3, not posted") overriding
what would otherwise be an ambiguous bare-number accessible name, while the VISIBLE text stays the
bare number so a 14-chapter grid still reads as a dense row rather than 14 lines of "Chapter N".

### Two of my own test mistakes, caught before commit

- A "posted count increases" test used the same simple static-resolve mock several earlier social
  tests use, and failed: the optimistic value reverts the instant a mock that always resolves to
  `DEFAULT_STATE` settles, so a `waitFor` after that point never sees the increment. Fixed with the
  same real-`applyPatch`-backed mock `mark-posted-button.test.tsx` already established.
- A two-book test queried `"Chapter 2"` with no way to tell the two grids' identically-numbered
  buttons apart. Fixed by scoping each assertion with `within()` against a `data-testid`d wrapper.

Full write-up of both in the bug report's own Phase 14c section.

### Verify — live

```
typecheck 0 · lint 0 · test 648/648 (7 new) · audit 13/13 · build 0
Playwright probe against a live pnpm dev, cleaned up afterward via chapter.set(posted:false):
  - click "Chapter 3, not posted" -> aria-label flips to "Chapter 3, posted", count "1 of 14"
  - RELOAD the route: still posted
  - toggled back off, confirmed database/state.json's chapters map is {} again (the reducer's
    own "prune an emptied book" behaviour, not something this phase had to implement)
screenshots: /social/books at 1440px and 1024px, light and dark — all 5 book cards, chapter
  grids (14/7/8/10/11 buttons matching each book's own chapter count), and the draft-shape
  block all render correctly in both modes
```
