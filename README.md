# Legible

A local job board, posting tracker and skill-gap workbench, built from a September 2026 analysis
of 49 job descriptions, and 803 live design roles from the 2026-12-01 refresh.

The name is the finding: **70% of the gap was legibility, not capability** — twelve of eighteen
gaps were things already done at the level the market asks for, that no hiring manager could
verify in ninety seconds.

## Why it exists

The analysis produced three self-contained HTML dashboards, still in `../analysis/`. They work,
and they are kept as the proof of concept. But they are opened as `file://` documents and keep
every piece of state in `localStorage` — which is scoped per browser profile *and* per origin. Open
the same file in a different browser and every applied status, note and tick is gone. They were
never in a file anywhere.

**The framework is not the fix.** A statically exported Next.js app opened as a file has the same
problem, because no browser can write to disk. What fixes it is a local server writing JSON into
`database/`, so any browser on this machine reads the same state — and that state is a text file
you can open, diff and debug.

## Running it

```bash
pnpm install
pnpm dev          # http://localhost:3000 — checks the database before starting
```

Node 24, pnpm 11.2.2, Python 3.10 for the harvest scripts.

> pnpm blocks dependency postinstall scripts and **exits non-zero**, which kills `pnpm dev` before
> it reaches `next dev`. `pnpm-workspace.yaml` declares `allowBuilds: { unrs-resolver: true }` to
> permit it. Note `allowBuilds` is the pnpm 11 key — `onlyBuiltDependencies` is the pnpm 10 form
> and is silently ignored.

## Routes

The sidebar: Home and Social, then three sections — **Job** (Open roles, Pipeline, Recently funded, New Grad 2027, Companies), **Skill** (Action, Analysis, Reference, each opening its views as tabs) and **Others** (Method, Design system). It collapses completely (the button beside the logo, or ⌘\\ / Ctrl+\\), leaving one small floating button in the top-left corner, to give a page the full width, and stays collapsed across pages and reloads until expanded.

| Route | What | Status |
|---|---|---|
| `/` | **Home**: the whole project at a glance. A "Needs attention" list first, built from every section and ordered by urgency (a failed refresh, unsorted imports, overdue or due-soon plan moves, an unmarked checkpoint, a stale harvest, saved roles that closed, open new-grad programs), then three bands: Apply (roles matching your filters, pipeline by status), Plan (Skill Analysis moves and checkpoint, Social weeks, ideas and reading) and Research (New Grad, Recently funded, Companies). Every figure is one its linked page shows in full (`src/lib/overview.ts`, pure and unit-tested) | live |
| `/jobs` | The 803-role board — sort, filter (one row of compact filter buttons: each shows only its name until set, then "Seniority: Mid" with a × to clear), search, virtualised (~40 DOM rows, not 803); click a row for the detail panel (19-row audit view, fit breakdown, company tab) and set a status or note there, saved to disk and visible in every browser. The Status column shows that status with its icon and name (or "Untouched" in grey) and is itself a picker: hover a cell and change the status in place, without opening the panel. AI-facing has its own column, Posted stacks the days above their note (stale, due date, closed), and Role widens to fill the screen so the table has no empty band on the right. When the window is too narrow for every column, Platform, Posted and AI-facing hide first; if it still does not fit, the table scrolls sideways with P, Company and Role pinned in place; the Posting filter (live, closed, unverified) is about the posting itself, and a closed or unverified posting says so in its Posted cell. Fully keyboard-navigable: arrows/`j`/`k`/Home/End/Page Up/Down move a roving focus ring, Enter opens the panel, Escape closes it, `/` jumps to search. | live |
| `/pipeline` | Every role you have touched, grouped by pipeline stage, with the applied date and your note | live |
| `/newgrad` | 33 findings on design new-grad and early-career programs, 5 open and eligible for a May 2027 start, each enumerated from the company's own careers site. Cards with a program take a status (shared with the role in Open roles when the posting is there), and it shows on Pipeline | live |
| `/funded` | 56 recently funded companies (rounds from Jun–Nov 2026), 36 with no designer posted, each role check made against the live board | live |
| `/companies` | 284 companies behind the board | live |
| `/method` | What the data covers, and what it misses by name | live |
| `/import` | The records the migration could not place — each old note beside its candidate requisitions, so you decide which one it belonged to | live |
| `/system` | Every token, variant and chart in the design system | live |
| `/skill-analysis` | The assessment itself, ported from `analysis/dashboard.html` — all thirteen views in three groups, each its own item under Skill in the sidebar with its views as tabs (Action / Analysis / Reference, formerly Work / Read once / Reference), with read-times and counts matching the prototype's own. `DATA` extracted to `database/harvest/skill-analysis.json` with the scatter's collision jitter precomputed, and `CONTENT`'s 22 hand-authored prose fragments plus the 22KB elicitation record extracted into git-tracked `database/content/skill-analysis/` (the elicitation parsed into 3 sections of 13 blocks rather than left as one blob). Action: Now (current-month status, checkpoint, the top-3 queue), Queue (a full sortable 8-column table with a live progress summary), Moves (six move write-ups plus the cumulative-hours track chart). Analysis: Findings (the waffle and the 2×2), Diagnosis (the capability scatter and the Pareto, both Recharts, each with a full data table behind a disclosure), Channels (a five-lane Gantt whose route shapes are parsed from prose), Calendar (the month strip plus a three-state Passed/Missed checkpoint per month). Reference: Scorecard (a dumbbell of the 16 most-demanded capabilities, scored twice), Elicitation (the 22KB record as 13 individually anchored blocks with a working index), Corpus (all 49 job descriptions, filterable on six fields plus search, sortable on six columns), Market (a 34-row grouped frequency bar and a 6-cluster bar — two charts the top-level plan's original graphics count missed entirely), Cuts (the curated 7-capability demand chart plus the nine-item kill list) and Method (how the corpus was built, including the 57-screenshot OCR pipeline notes). Every figure the prototype hardcoded now reads a live aggregate. Design-system and accessibility audit complete: axe clean across all 13 routes (two real heading-order gaps fixed; the rest are documented recurrences of already-accepted boundaries), keyboard-navigable with a visible focus ring at every stop, no motion to disable under `prefers-reduced-motion` | done |
| `/social` | Five-view posting tracker (Start here, Idea bank, Book track, Twelve weeks, Playbook), ported from `analysis/social.html`, fully live. The idea bank filters by pillar/platform/minutes, groups by pillar, opens a detail panel with LinkedIn/X/Why tabs and a "mark as posted" control, and a dialog to add your own idea; the book track is five per-chapter toggle grids; the twelve-week log has a shipped toggle and a free-text result per week and opens the SAME idea panel the idea bank uses (shared across routes via a `?idea=` URL param), all saved to disk | live |

## Design system

**shadcn, via preset `b1D0dxoG`** — `base-mira` (Base UI), neutral, Geist, small radius, lucide.
Components *and* theming. There is exactly **one** addition beyond the preset: `--success`,
mirroring the `--destructive` recipe, because the neutral palette ships a negative pole and no
positive one — so "offer" would otherwise render identically to "applied".

`/system` is not a scratch page. It carries the signal budget, every variant, and a **greyscale
proof**: the ten status badges rendered twice, the second copy with all colour removed. The claim
of the design is that identity is carried by glyph and fill weight rather than hue, and that panel
is where the claim is tested.

## Data

```
database/
├── harvest/        machine-generated. disposable, rebuildable, gitignored.
├── content/        hand-authored prose (social + skill-analysis), extracted once,
│                   git-tracked — no generator exists for any of it
├── state.json      your truth — statuses, notes, applied dates, ideas, weeks, moves, checks
└── changes.jsonl   append-only log, one JSON per line
```

`state.json` and `changes.jsonl` sit *outside* `harvest/` on purpose: it makes it structurally
impossible for a re-harvest to clobber your progress.

Nothing ever opens `state.json` for writing. It is replaced by `rename(2)`, from a temp file in
the same directory, fsynced first — so a crash leaves either the old complete file or the new
one, never a truncated one. Writers are serialised twice over: a `globalThis`-pinned queue inside
the process, because `next dev` evaluates a module more than once, and an `O_EXCL` lockfile
across processes, for the second `pnpm dev` or the import script in another terminal. A lock
timeout throws rather than writing unlocked.

Reads are consistent with that guarantee, not just writes: `readState()` checks `state.json`'s
mtime before trusting its own in-memory copy, so a write from any OTHER process — the CLI
importer, `pnpm replay -- --write`, a second `next dev` — shows up on the next request against an
already-running server, with no restart. That gap existed until phase 10c: an already-running dev
server used to report stale progress forever after an out-of-process write, silently.

```bash
pnpm refresh       # discover, scrape, build and import (same as the rail's Refresh jobs button)
pnpm replay        # rebuild state.json from changes.jsonl alone (--write to apply)
pnpm import:legacy # carry localStorage progress across; DRY RUN unless --write
```

The old job key was `company|title` lowercased, which is not unique: **41 groups of requisitions
in this harvest collapse into one record each, and 52 rows lose their own status** — Brex's San
Francisco and New York brand-designer reqs shared a single entry. The importer refuses to guess
between them. It buckets those keys into `database/import-pending.json` and **`/import`** asks,
showing the old record verbatim beside each candidate's location, posted date and id. The note
you wrote at the time is usually what answers it.

`--fanout-statuses=save-later,interested,reach-out` is the one shortcut, off by default: those
three say the same true thing about every candidate, so they can be copied to all of them.
`applied` / `screening` / `onsite` / `offer` / `rejected` never are, and neither is a
non-committal status carrying a note or a date — those are facts about one requisition, and
duplicating them would put a claim in your pipeline that you never made. The CLI and the button
apply the same predicate, so they cannot disagree. Answers survive a re-import, which matters
because the export snippet tells you to run it once per browser profile. A record is never
resolved for you — the rail carries a persistent "N imported records still need a home" banner,
on every page, until `/import` says otherwise. The `unmatched` bucket (a requisition the harvest
no longer has) stays in the file forever, resolved or not: it is the only place that fact is
recorded once the posting itself is gone.

The log is the database and the snapshot is a cache, not a figure of speech:
`replay(DEFAULT_STATE, changes.jsonl)` deep-equals `state.json`, asserted after 500 randomised
patches. Delete `state.json` and `pnpm replay -- --write` brings it back byte-identical. Every
record carries the **whole** previous and next value rather than a diff, so a crash between the
log append and the snapshot rename heals automatically on the next read — and because the log is
always written first, the one unrepairable direction cannot occur.

The pipeline lives in `../jobs/_work/`, and its **code** is read-only to this app. One exception,
agreed explicitly: `harvest_all.py` gained a one-line `isinstance(jobs, list)` guard (backup at
`harvest_all.py.bak`) because a dead Lever board returns `{"ok": false}` rather than a list,
which crashed the whole refresh. That tree is not under git, so the `.bak` is the only revert
path.

**Refreshing.** The **Refresh jobs** button at the bottom of the rail and `pnpm refresh` run the
same thing, `scripts/refresh.py`, and each sees the other's progress. It runs the pipeline's
scripts in order rather than its `refresh.sh`, which lets it work around three of the pipeline's
defects without editing it (bug report #192–#194):

1. back up `database/harvest/` (the last three backups are kept in `database/.harvest-backups/`)
2. look for new job boards: all three probes, merged into `resolved-all.json` as a union, so a
   board is only ever added
3. scrape every board with the pipeline's own `harvest_all.fetch`, with no 1,200-board cap
4. re-fetch every board that came back empty, slowly, because a Greenhouse timeout reads as an
   empty board and silently dropped 71 roles on 2026-11-25
5. scrape Amazon, Meta, SmartRecruiters, Workday and the custom sites
6. score and build (`consolidate → score → merge → gendata`)
7. import into `database/harvest/`

It takes about 5 minutes. Running the pipeline writes its own data files in `../jobs/_work/`, as
it always has. Nothing touches `database/harvest/` until step 7, which writes atomically with
`meta.json` last, and a failure during it restores the backup, so a failed run never leaves the
app half-updated. Progress lives in `database/refresh/status.json` behind a pid lock, and a run
that dies mid-way reads as interrupted rather than running forever. The button is hidden
wherever `../jobs/_work/` is absent, including any deployment. Recently funded and New Grad are
research, not scrapes, so they are not part of it.

After a successful import it also rewrites the harvest figures this README quotes (the same ones
audit check 28 verifies), so a refresh never leaves the README or the audit stale. The rail shows
how old the harvest is and calls it stale after 14 days. Current harvest: **2026-12-01**, 803 roles, 787 live, 356 with
stated pay, from 4,690 companies probed and 35,431 open jobs scanned. Two companies could not be
harvested and are named with the reason on `/method`: **IBM** and **Tractian**.

A refresh never drops a job you acted on. Each harvest is a full snapshot, so a posting the board
no longer lists is simply absent from it; `import_harvest.py` carries any job with a status, date
or note forward from the previous harvest as `closed`, with the date it was `lastSeen`, so
Pipeline keeps showing it. Jobs nobody touched just drop out.

## Design rules

`DESIGN.md` holds the design rules learned from the owner's corrections, each with its reason;
five are enforced by `pnpm run audit` (checks 31–35). Every page opens with one shared header: the title, with its helper text underneath at full width.

## Unslop records

`unslop/` holds a design polish pass (the unslop skill, polish mode) over every page, one folder
per route, nested the same way (`unslop/social/ideas`, `unslop/skill-analysis/gaps`). Each holds a
README with the audit, what changed and suggestions left for later, before/after screenshots in
light and dark, and square and 16:9 videos of the changes. `unslop/README.md` indexes all 27.

## Checks

```bash
pnpm run next      # the next unbuilt sub-phase, its model/effort, and bugs it owns
pnpm run verify    # the database: schema, log/snapshot agreement, replay invariant
pnpm run audit     # 18 mechanical checks (five enforce DESIGN.md), non-zero on any failure
pnpm run sweep     # every route x 2 desktop widths x light/dark: console errors,
                   #   hydration mismatches, overflow, focus rings, screenshots
pnpm test          # vitest — 959 tests: state layer, table data, cells, sorting, filters, search,
                   #   detail panel, status, pipeline, migration, keyboard nav,
                   #   the posting tracker, the refresh panel, Home, and the whole Skill Analysis port
pnpm typecheck     # tsc --noEmit; vitest strips types, so it cannot catch these
pnpm lint          # 0 errors (4 known warnings)
```

These assert the *absence* of drift rather than the presence of a palette: no bespoke tokens, no
raw colours, no un-tokenised `var()` reaching a chart, the preset intact, fonts resolving, no
dual-axis charts, every mark non-animated, every nav route 200, and the figures quoted in this
README still matching `database/harvest/meta.json`. That last one is why a `pnpm refresh` cannot
quietly leave this file asserting last week's numbers.

None of the above drives a keyboard or asks what a screen reader would say, which is why two
separate accessibility passes run `@axe-core/playwright`: the original 7 job-board routes, and —
once `/social` and `/skill-analysis` existed — a second pass across all 27 nav routes in the app.
Both ran a manual keyboard-only tab-through and a `forced-colors: active` render alongside axe.
The first pass found more real defects than any other single phase up to that point — every
filter control's label was visual-only with nothing wired to the control underneath, `/funded`
used `<dl>` with no `<dt>`, tabbing into a chart showed no focus indicator at all. The second pass
found two real WCAG heading-order bugs in the Skill Analysis components (fixed) and confirmed the
rest of what axe flagged was either the same preset-level contrast shortfall already accepted in
the first pass, or the source document's own markup (an empty table header cell, verbatim from
`analysis/dashboard.html`). Three findings are left open on purpose, with the reason written down
rather than silently accepted: a preset-level contrast ratio this project does not override
(`--muted-foreground` and the `destructive` tint recipe both measure ~4.0–4.3:1, just under the
4.5:1 AA-body line, recurring wherever a badge or nav count sits on a tinted background), a Base
UI dev warning whose suggested fix would have changed a real navigational link's accessible role
from `link` to `button`, and the source's own empty table headers in a handful of hand-authored
content tables.

## Layout

```
src/app/          routes; globals.css holds the preset output
                  social/ (5 views) and skill-analysis/ (13 views) alongside the job board
src/components/   ui/ is shadcn (24 components); the rest is app-level
                  social/ and skill-analysis/ hold each port's own view-specific components
src/server/       harvest.ts, social.ts, skill-analysis.ts — read-only, memoised on buildId
src/lib/          statuses, nav, job shaping, contrast
                  social.ts, social-filters.ts — the posting tracker's domain types + filters
                  skill-analysis.ts, skill-analysis-{nav,dates,figures,corpus}.ts, elicitation.ts
                    — the assessment's types, nav config, and every pure date/chart/table helper
src/lib/db.ts     the state layer's public surface (server-only)
src/lib/db/       schema, reducer, atomic writes, lock, log, replay — ONE shared reducer and
                  ONE `StatusProvider` context extended by every one of the three ports, never
                  a separate store per feature
src/app/_actions/ the one mutation entry point
src/lib/normalize.ts, archetypes.ts, columns.ts  the job-board table's data layer
src/server/search-index.ts  the server-side search haystack + bitset (GET /api/search)
src/lib/bitset.ts, use-search-bits.ts  the client half: decode + debounce + cancel + cache
@tanstack/react-virtual  the job table renders ~40 DOM rows regardless of filtered count
src/components/jobs/  the 12 cell renderers, one component per column
scripts/          import_harvest.py, import_social.py, extract_skill_analysis_data.py,
                  audit.mjs, replay.ts, verify-db.ts, next-phase.mjs,
                  screenshot.mjs, visual-sweep.mjs,
                  export-localstorage.js + import-localstorage.ts (the migration)
database/         see above
initialBuildPlan/ the build plan, split into runnable pieces
unslop/           per-route design polish records (see above)
.claude/skills/   phase-check — the verification protocol run at every phase boundary
```

~31,700 hand-written lines across `src/` and `scripts/` (including tests), plus 24 generated
shadcn components (~2,500 lines) and 26 hand-authored content fragments extracted verbatim into
`database/content/` (HTML/JSON, not meaningfully countable in lines — they are single-blob prose,
not code).

## Status

**Done.** `initialBuildPlan/` split the build into **15 phases and 42 sub-phases**; 41 are built
and one (11b, a narrow-screen card layout) was deliberately descoped — this is a desktop-only
tool. [`BUDGET.md`](initialBuildPlan/BUDGET.md) gives time, tokens, model and effort for every
sub-phase and tracks completion as it happened, and
[`initial-build-plan-bug-report.md`](initialBuildPlan/initial-build-plan-bug-report.md) records
every one of the **187 defects** found while building — how each was found, and whether (and why)
it was fixed.

That second file exists because of what it measures: a meaningful fraction of those 187 passed
`tsc`, `lint`, the full test suite and the audit, and were found only by deliberately probing —
looking at a rendered screenshot, tracing a mutation, reading the source instead of trusting the
plan. So closing a phase ran a protocol, not just the tests, every single time: it is written down
as the `phase-check` skill.

Since the plan closed, the app has had a round of refinements outside it: the sidebar regrouped
into Job, Skill and Others (and collapsible to a floating button with ⌘\), Open roles with
an inline status picker, a separate AI-facing column, pinned first columns when the table
scrolls sideways and compact filter chips whose menus fit their longest option, a role panel at 30% of the viewport, and the unslop
pass across every page. Those defects are logged in the same bug report, up to #269.

On 2026-12-01 the app took in an updated context file (`arsh-context-2.md`, covering September
to December). Fit scores now read the level as mid at big tech and senior or founding at
startups, and give NYC-area roles a small lift (the points are scaled to 100, and the role panel
shows a Location line). The Skill pages carry dated notes where the new file corrects them (the
new-grad route, DWA, Zomato), and Pipeline has the Duolingo, Ramp and DoorDash applications. DoorDash's job board is now
fetched (it had been missed), and New Grad 2027 cards take a status, which shows on Pipeline
like any role's.

A bug deferred to a later phase named that phase as its owner, and **audit check 30 failed the
build if the owning phase was marked done while the bug was still open**. Because of that, the
plan could not reach its own last phase with anything left outstanding — *"the plan is finished"*
and *"there are no known bugs"* ended up being the same event, by construction rather than by
discipline alone.

The spine was **phase 1** (the file-backed state layer) and **phase 9** (server-side status).
Together they are the point where you mark a role applied in Chrome, open Safari, and it is still
there — which is the entire reason this exists. Everything after that — search, virtualisation,
the detail panel, migration, keyboard nav, the design audit, `social.html`'s posting tracker, and
the full `dashboard.html` → Skill Analysis port — extended the same state layer and the same
`StatusProvider` rather than building a second one.
