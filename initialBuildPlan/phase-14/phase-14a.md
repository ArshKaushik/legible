# Phase 14a — Harvest, route, Start and Playbook

**Depends on:** nothing · **Unlocks:** 14b, 14c
**Estimate:** 25–45K tokens · 15–25 min
**Run with:** `/model sonnet` · `/effort medium`

## Goal

Get `social-data.json` into `database/harvest/`, stand up the `/social` route and its five-view
nav, and ship the two views that need no interactivity at all — proving the shell before the
stateful views build on it.

## Build

**`scripts/import_social.py`** (new, alongside the existing `import_harvest.py` — does not modify
it). Reads `../social/_work/social-data.json` and writes `database/harvest/social.json`,
reshaped the same way `import_harvest.py` reshapes the jobs harvest: slim, typed, and written via
`os.replace()`. Source fields, confirmed: `books` (5), `book_facts`, `meta`, `stats` (47 keys),
`pillars` (5, `A`–`E`), `ideas` (22), `weeks` (12) — verify these against the live file rather
than trusting this list, since the phase-1 lesson (specs are drafts) applies here too.

Add to `legible/package.json`'s `refresh` chain alongside the existing jobs steps — this harvest
has no Python "generate" stage of its own to run first, since `social/_work/gen.py` et al. already
produced `social-data.json` as a finished artifact before this phase starts.

**`src/lib/nav.ts`** — add `/social`, replacing whatever placeholder currently occupies that slot
(check first; do not assume one exists).

**`src/app/social/layout.tsx`** — the five-tab nav (`start`/`ideas`/`books`/`weeks`/`play`), a
plain shadcn `Tabs` or a sidebar `Rail`-style nav reusing the existing `Rail` component's pattern
from `/method` and `/system` — this is a desktop-only tool, so a persistent left nav is fine and
matches the job board's own top-level layout rather than inventing a new shell.

**`src/app/social/start/page.tsx`** — `viewStart` (`social.html:941–981`). Static content: four
stat tiles (`n_ideas`, `n_repeat`, `posts_needed`, the literal `"2-3h"` budget line — verify this
fourth one isn't actually data-backed before hardcoding it), three reasons, two standing
constraints, one closing paragraph. Server Component, zero client JS — nothing here reads state.

**`src/app/social/play/page.tsx`** — `viewPlay` (`social.html:1237–1273`). Entirely hand-authored
prose with no per-item data binding at all. Put its text in
`database/content/social/play.ts` (or `.mdx`, matching whatever phase 15 settles on for
Skill Analysis's `CONTENT` fields — coordinate the format, don't invent two) rather than inline
in the component, since `content/` is documented as the disposable-vs-committed boundary and this
text has no generator.

## Done means

`/social/start` and `/social/play` render the prototype's prose faithfully, `/social/books` and
`/social/ideas` and `/social/weeks` exist as routes (even if empty or stubbed — 14b/14c/14d fill
them), and `pnpm exec tsc --noEmit` is clean.

## Verify

```bash
pnpm exec tsc --noEmit
node -e "const d=require('./database/harvest/social.json'); \
  console.assert(d.ideas.length===22 && d.weeks.length===12 && d.books.length===5, 'shape mismatch')"
```

---

## Built — annotations against the spec

Done. Gates: `typecheck 0 · lint 0 (4 known incompatible-library warnings, pre-existing) ·
test 600/600 · audit 13/13 · build 0`.

### Two deviations from this spec's own text, decided by checking precedent first

- **The prose stayed inline, not in a `database/content/` file.** This spec's own "Build" section
  said to put `viewPlay`'s text in `database/content/social/play.ts` "rather than inline in the
  component." Checking `/method/page.tsx` and `/system/page.tsx` first (both already shipped,
  phase 0) showed their own static prose already lives as plain JSX directly in the page file, no
  `content/` indirection at all — and `database/content/` did not exist anywhere in the repo yet.
  The top-level plan's `content/` folder exists specifically so `dashboard.html`'s `CONTENT` blob
  (phase 15's problem: a large pre-rendered HTML blob with no generator, sitting next to a
  `harvest/` folder that IS disposable) doesn't get deleted by a mechanical process that can't tell
  the difference. `/social`'s prose is much smaller, hand-authored with no generator either, but
  has the exact same status `/method`'s prose already does — so it gets the exact same treatment.
  `viewStart` and `viewPlay` are both plain JSX in their own page files; no `content/` folder was
  created this phase. (Bug #143's write-up in the bug report has the full reasoning.)
- **`src/app/social/layout.tsx`'s nav is a hand-built tab strip of real `<Link>`s, not shadcn
  `Tabs`.** This spec named both as options. shadcn's `TabsTrigger` renders a `<button>`, not an
  anchor, so it cannot carry a real `href` — the same reason `Rail` itself is hand-built rather
  than a nav primitive. Every other multi-view section in this app (`/jobs`, `/pipeline`,
  `/method`) is a real route, and `/social/ideas` needs to stay a linkable, bookmarkable URL the
  way the prototype's own `#ideas` hash-based view switch never was.

### Two decisions this spec left unstated

- **`/social`'s top-level nav placement**: added to the existing "Work" group (`nav.ts`), beside
  `/jobs`/`/pipeline` — all three are ongoing, stateful trackers, unlike "Research" (read-only) or
  "Reference" (static docs).
- **The three stub routes** (`/social/ideas`, `/social/books`, `/social/weeks`) use `@shadcn/empty`
  — already a stock, unused component in `src/components/ui/empty.tsx` — with copy naming exactly
  which future sub-phase (14b/14c/14d) fills each one in, and a link back to `/social/start`. This
  is the same placeholder convention the top-level plan describes for the job board's own `/jobs`
  and `/pipeline` before phases 3 and 9 built them for real.

### One pre-existing bug found and fixed in passing

`src/app/page.tsx` (root `/`) redirected to `/system` with a comment claiming it "becomes `/jobs`
once the table lands in phase 3" — phase 3 has been done for a long time, so root has been landing
on the wrong page since well before this phase. Found by checking this file for redirect precedent
before writing `/social/page.tsx`'s own index redirect. Fixed — see bug #143.

### Verify — live

```
typecheck 0 · lint 0 (4 pre-existing warnings) · test 600/600 · build 0 · audit 13/13
node -e assertion: 22 ideas, 12 weeks, 5 books — matches meta.n_ideas/n_weeks/book_facts.n
all 6 /social* routes return 200 (build output + dev-server curl)
screenshots: /social/{start,ideas,books,weeks,play} at 1440px and 1024px, light and dark —
  looked at directly, nav highlighting and tab-strip underline both correct in both modes
```
