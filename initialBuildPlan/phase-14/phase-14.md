# Phase 14 — `social.html`: the posting tracker

**Estimate:** 120–200K tokens · 35–60 min · four sub-phases
**Depends on:** everything through phase 13 · **Unlocks:** phase 15

## Goal

Port the five-view posting tracker — idea bank, book track, twelve-week log, playbook — onto the
system phases 1–13 already built. This is the easy port: no charts, and the data is already clean.

## Why this one first

Skill Analysis (phase 15, porting `dashboard.html`) needs a data-extraction step that doesn't exist yet and twelve
graphics to migrate. `social.html` needs neither. Every piece of infrastructure it needs — the
patch reducer, the schema, the server action, the optimistic-update provider, the Sheet-with-tabs
detail-panel pattern — is already built and tested from the job board. This phase is proof that
the architecture generalises, at low risk, before phase 15 spends it on the hard case.

## The one fact that resizes this phase

**Every piece of state `social.html` needs already exists in the schema, unused — and it has
already been corrected once, during phase 10's import work, against the real prototype rather
than the original spec.** `src/lib/db/schema.ts:173–178` declares `moves`, `checks`, `posted`,
`myIdeas`, `weeks`, `chapters` — all six defaulted to `{}` at `schema.ts:219–224` — and
`src/lib/db/patch.ts:33–47` already carries `post.set`, `idea.add`, `idea.remove`, `week.set`,
`chapter.set` in the `Patch` union. Nothing in `db/*` changes in this phase.

**Read the bug report before trusting a memory of `social.html`'s shape.** Bugs #24, #25, #117,
#118, #119 (`initial-build-plan-bug-report.md`) are all corrections the phase-10 migration already
made after finding the original job-board-era plan wrong about this exact file — `MyIdeasSchema`'s
id format, its field set, `post.set`'s date semantics, and `addIdea`'s boilerplate `why` text. The
schema quoted below already reflects those fixes; this phase's job is to build UI against the
schema as it stands today, not to re-derive it from the prototype a second time.

## Old state → new schema, exactly

Measured directly against `analysis/social.html`'s own `NS = 'arsh.social.v1.'` namespace
(`social.html:798`) and its four `readJSON`/`writeJSON` keys, cross-checked against the
already-corrected schema:

| Old key | Shape (measured) | New home | Patch kind |
|---|---|---|---|
| `done` | `id -> {at}` — the prototype never writes a `note` (`social.html:822–826`); `PostedSchema` (`schema.ts:107–110`) keeps `note` optional anyway, for a hand-edited store | `state.posted` | `post.set` (`{id, done, at?}` — `at` exists only so an imported historical date isn't overwritten with today, per bug #117) |
| `mine` | **array** of idea objects (`social.html:813,1029–1041`) | `state.myIdeas` (a **map**) | `idea.add` / `idea.remove` |
| `log` | `week -> {shipped?, result?}` (`social.html:813,1213–1227`) | `state.weeks` | `week.set` |
| `books` | `bookId -> {chapterNum: 1}`, read ad hoc, not in the initial `state` object at all (`social.html:1131,1156–1158`) | `state.chapters` | `chapter.set` |

Two real decisions, both already made by phase 10 and worth carrying forward rather than
re-deciding:

- **`mine` is an array, `myIdeas` is a map**, and the id format is `mine[-_][0-9a-z]+`
  (`schema.ts:127`) — the prototype's own `mine-<epoch ms>` (hyphen) is accepted alongside
  `mine_<base36>` (underscore) specifically so a migrated id is never rewritten (bug #24: rewriting
  an id during import is how you lose the record it pointed at). New ideas created going forward in
  this phase's own UI can use either separator; there is no reason to introduce a third format.
- **`idea.add` and `MyIdeasSchema` persist only `title`, `why?`, `li?`** (plus reducer-assigned
  `createdAt`/`order`) — `patch.ts:44` and `schema.ts:128–137`. The prototype's `addIdea()`
  hardcodes `pillar: 'A'`, `mins: 20`, `platform: ['linkedin','x']`, `source: 'You'`,
  `companies: []` on every manual add (`social.html:1035–1037`) and the schema's own comment says
  why they aren't persisted fields: they're identical for every hand-added idea, so they're a
  render-time default, not state worth storing. **Do not add form controls for them** — a richer
  add-idea dialog than title + optional why + optional li would be building fields the schema has
  no room for.

## Data source

`social/_work/social-data.json` (already git-tracked, hand-authored via the existing Python
pipeline — **not touched by this phase**). Confirmed top-level shape: `books` (5), `book_facts`,
`meta`, `stats` (47 keys), `pillars` (5, keyed `A`–`E`), `ideas` (22), `weeks` (12). This is
**already the harvest's finished output** — `social/_work/gen.py`, `stats.py`, `books.py` and
`ideas_ab.py`/`ideas_cde.py` (see the top-level plan's Python-boundary section) are its writers,
and none of them are edited here.

## Views, confirmed against the prototype

`VIEWS` array at `social.html:1276`: `start`, `ideas` (idea bank), `books` (book track), `weeks`
(twelve weeks), `play` (playbook). Zero charts across all five — `figure`/`draw*` functions
don't exist in this file. `viewStart` and `viewPlay` are static hand-authored prose with no
per-item data binding (`social.html:941–981`, `1237–1273`); `viewIdeas`, `viewBooks`, `viewWeeks`
are the three with real interaction.

## `window.prompt` does not port

`addIdea()` (`social.html:1029–1041`) is a bare `window.prompt()` call — a browser API with no
React equivalent and no place in a shadcn-based UI. This phase replaces it with a real `Dialog`,
but scoped to exactly what `idea.add` can carry: `Input` for `title` (required), and optional
`Textarea`s for `why` and `li`. Per the schema note above, this is **narrower** than a form
exposing pillar/minutes/platform would be — those aren't a gap to fill in, they're fields the data
model deliberately doesn't have room for. The one genuine improvement over the prototype: letting
the user type a real `why` instead of silently stamping the boilerplate
`"Your own. Written down before it evaporated."` (bug #118) into every manual add.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [14a](phase-14a.md) | Harvest, route + nav, Start and Playbook | 25–45K | — |
| [14b](phase-14b.md) | Idea bank — filters, list, detail panel, add-your-own | 40–65K | 14a |
| [14c](phase-14c.md) | Book track — chapter grid | 20–40K | 14a |
| [14d](phase-14d.md) | Twelve weeks — the log, cross-linked to the idea panel | 25–45K | 14b |

`14c` depends only on `14a`, not `14b` — the chapter grid touches `state.chapters` and
`social-data.json`'s `books`/`book_facts` only, never the idea list. It can run in parallel with
`14b` if budget allows.

## Risks

- **The detail panel is `RoleSheet` again, structurally.** `openPanel()`/`drawPanel()`
  (`social.html:869–938`) is a title + 3-tab (`li`/`x`/`why`) side panel with a status action
  (`mark as posted`) — the same shape `role-sheet.tsx` and `role-tab.tsx` already solved, tabs and
  all. Reuse the pattern (a `Sheet` + `Tabs` shell, a status control in the header), not the
  files — the domain objects don't share a type.
- **`viewWeeks` cross-links into the idea list** (`social.html:1197,1207`: clicking a week's
  "substantial"/"light" post opens that idea's own panel via `byId()`). The two views' state must
  share one panel-open mechanism, not two independent ones, or the same idea can show two
  different `done` states depending on which view opened it.
- **`viewPlay` and parts of `viewStart` are hand-authored prose with no source JSON field** —
  same category as Skill Analysis's `CONTENT` strings in phase 15. It goes in
  `database/content/`, git-tracked, not `database/harvest/`, because no generator produces it.
