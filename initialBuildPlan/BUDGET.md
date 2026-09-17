# Budget — every phase and sub-phase at a glance

Time, tokens, model and effort for all 15 phases and their 42 sub-phases — 32 for the job board
(phases 1–13), 10 more for `social.html` and Skill Analysis (phase 15, porting `dashboard.html`)
(phases 14–15, "Beyond the job board" below).

**✱ marks a measured time, not an estimate.** Those are taken from the gap between git commits,
so they include the minute or two between a hand-off and the next instruction — the real working
time is a little lower. Every unmeasured row has been rescaled to match: the first six sub-phases
came in at about **40% of the original estimate**, so the remaining ones are the old numbers times
0.4. The token figures have NOT been rescaled, because nothing has measured them yet; treat them
as the loose upper bounds they were.

## The principle behind the model column

**Spend Opus where a mistake is expensive or hard to detect. Use Sonnet everywhere else.**

A mistake is expensive when it is:

| | Why | Where |
|---|---|---|
| **Silent** | you do not notice until data is gone | atomic writes, locking, the ENOENT distinction |
| **Irreversible** | it writes into your real progress | the migration |
| **Foundational** | everything sits on it and a later change cascades | schema, the pure reducer |
| **Trap-laden** | a plausible-looking answer is wrong | the TanStack sort adapter |

A mistake is cheap when it is **visible** (you see it on screen), **type-caught** (tsc finds it),
or **isolated** (one component, easy to revert). Almost all the UI work is cheap in this sense.

**The sub-phase files are what make Sonnet viable.** Each one already carries the design, the
done-condition and the verification, so a Sonnet session executes a decision rather than making
one. That is the actual mechanism by which this saves usage — not the model swap on its own.

---

## The table

Mark the **Done** column as each sub-phase lands, so this file doubles as the tracker.
`pnpm run next` reads this table, so the next phase's model and effort never need a lookup here.

`✅` complete · `🔶` partially done · blank = not started

| # | What it is | Time | Tokens | Model | Effort | Done | What it does |
|---|---|---|---|---|---|:--:|---|
| **1** | **Data layer — the actual fix** | **~1h** ✱ | **155–245K** |  |  | ✅ | The file-backed state layer that fixes the original bug: progress lives in a file, not in one browser's localStorage. |
| 1a | Paths, zod schema, `DEFAULT_STATE` | 20m ✱ | 25–40K | Sonnet | medium | ✅ | Every path in one module, and a schema strict enough that a malformed `state.json` fails loudly instead of resetting you to empty. |
| 1b | `patch.ts` — the pure reducer | 8m ✱ | 30–50K | **Opus** | high | ✅ | One pure function with no clock or filesystem, so the browser and the server run the identical reducer and an optimistic update cannot drift from what gets saved. |
| 1c | Atomic writes + two-tier lock | 13m ✱ | 40–60K | **Opus** | **max** | ✅ | `rename(2)` is the only thing that ever touches `state.json`, and two tiers of locking stop a second `pnpm dev` from interleaving writes. |
| 1d | Read/write path, log, replay invariant | 12m ✱ | 40–60K | **Opus** | **max** | ✅ | Makes the append-only log the real database: replaying it rebuilds `state.json` exactly, so a crash mid-write heals itself on the next read. |
| 1e | Barrel, server action, predev gate | 11m ✱ | 20–35K | **Opus** | medium | ✅ | One public surface and one mutation entry point, plus a database check that runs at `pnpm dev` rather than failing at your first click. |
| **2** | ~~Static views~~ — done in 0d | — | — | — | — | ✅ | Already built: `/newgrad`, `/funded` and `/companies` render on the server with zero client JavaScript. |
| **3** | **Table, plain** | **24–40m** | **85–145K** |  |  |  | The 860-row board rendered for the first time — every column visible, nothing interactive yet. |
| 3a | Normalisation + 12 column defs | 8–14m | 30–50K | Sonnet | medium | ✅ | Turns a raw harvest row into what the table needs, and declares all 12 columns in one place so widths and sort keys cannot drift apart. |
| 3b | The 12 cell renderers | 8–14m | 30–50K | Sonnet | medium | ✅ | Priority, status, fit, pay, posted and the rest — each cell doing exactly one job, using the components built in phase 0. |
| 3c | Table shell + `JobsView` | 8–12m | 25–45K | Sonnet | medium | ✅ | The table itself with fixed layout, rendering every row — now 11 columns, Deadline merged into Posted after a real screenshot caught the duplication. |
| **4** | **Sorting** | **16–24m** | **60–100K** |  |  |  | Multi-level sort, because the order is the information on a board like this. |
| 4a | `sort.ts` + the adapter | 8–12m | 30–50K | **Opus** | high | ✅ | TanStack's multi-sort behind a small adapter, including the two traps: `sortDescFirst` is inferred from column type (five columns, not four), and the removal flags are coupled. |
| 4b | `SortBar` + 11-case matrix | 8–12m | 30–50K | Sonnet | medium | ✅ | The sort chips, verified against 11 cases covering click, shift-click, flip, remove and snapping back to the default. |
| **5** | **Filters + URL state** | **22–34m** | **80–135K** |  |  |  | All 14 filters, with the URL as the source of truth so a filtered view is a link you can keep. |
| 5a | Parsers + `rowPasses` predicate | 8–12m | 30–50K | Sonnet | high | ✅ | One `useMemo` predicate for every filter, with defaults declared exactly once — which kills the bug where `reset` disagrees with first load. |
| 5b | The 16 controls | 8–12m | 30–50K | Sonnet | medium | ✅ | The controls themselves, including the archetype select, the workplace filter, and `fresh` — three the prototype either never exposed or the spec's own table omitted. |
| 5c | Reset, count, empty state | 6–10m | 20–35K | Sonnet | medium | ✅ | Reset, a live result count, and an empty state that names which filter is hiding everything rather than showing a blank table. |
| **6** | **Search** | **12–20m** | **50–90K** |  |  |  | Free-text search that stays instant without shipping 4.8MB of descriptions to the browser. |
| 6a | Server haystack + bitset route | 6–10m | 25–45K | Sonnet | high | ✅ | The server keeps a prebuilt lowercased haystack and answers with a 108-byte bitset, so a response is the same size whether it matches 3 rows or 800. |
| 6b | Client hook, composed into filter | 6–10m | 25–45K | Sonnet | high | ✅ | Debounced and cancellable, keeping the previous result applied while a request is in flight so the table never flashes empty mid-keystroke. |
| **7** | **Virtualisation** | **12–20m** | **50–90K** |  |  |  | Render only what is on screen, which is what lets the 400-row cap go. |
| 7a | `useVirtualizer` + fixed layout | 6–10m | 25–45K | Sonnet | high | ✅ | Makes a keystroke cost O(viewport) instead of O(841 rows), and deletes the 400-row cap by construction rather than by raising it. |
| 7b | Sticky header, cap removal | 6–10m | 25–45K | Sonnet | medium | ✅ | Sticky header, and checking that scroll position and row identity survive a re-sort. |
| **8** | **Detail panel** | **24–36m** | **90–150K** |  |  |  | The side panel, where the 5.5KB description is fetched only when you open it. |
| 8a | Route + Sheet shell | 8–12m | 30–50K | Sonnet | medium | ✅ | The panel shell and its route, with the description fetched lazily instead of shipped with every row. |
| 8b | Role tab | 8–12m | 30–50K | Sonnet | medium | ✅ | The full description, the fit breakdown, and the start-date signals for that one requisition. |
| 8c | Company tab | 8–12m | 30–50K | Sonnet | medium | ✅ | Funding, team size and the company's other open roles, from the sparse company records. |
| **9** | **Status, server-side — the payoff** | **22–34m** | **85–145K** |  |  | ✅ | The moment the whole rebuild exists for: mark a role applied in Chrome, open Safari, it is still there. |
| 9a | Action + provider + optimistic | 8–12m | 30–50K | **Opus** | high | ✅ | Wires the server action to a client provider with optimistic updates, running the same pure reducer on both sides. |
| 9b | `StatusSelect`, column, hide actioned | 8–12m | 30–50K | Sonnet | high | ✅ | The status picker, the status column and `hide actioned` — all driven from `statuses.ts`, so adding a status is one edit. |
| 9c | `/pipeline` view | 6–10m | 25–45K | Sonnet | medium | ✅ | The same rows grouped by the status you set, which is the view that answers "what do I owe anyone today". |
| **10** | **Migration** | **24–36m** | **90–150K** |  |  |  | Bringing your existing localStorage progress across without inventing any of it. |
| 10a | Export snippet + import script | 8–12m | 30–50K | **Opus** | high | ✅ | A console snippet that dumps the old storage, and a dry-run importer mapping seven key families into the new shape. |
| 10b | `/import` conflict UI | 10–14m | 35–55K | **Opus** | high | ✅ | The screen for the ambiguous legacy keys (41 in this harvest, not the plan's 44 — counted at render time), showing each old record beside its candidates so you decide rather than a heuristic guessing. |
| 10c | Apply and verify | 6–10m | 25–45K | Sonnet | medium | ✅ | Ran a synthetic-but-real import against a live server (the user's actual browser export is theirs to run later) and proved nothing was dropped and nothing was invented — which surfaced bug #124, a stale cross-process read cache. |
| **11** | **Keyboard** (11b descoped — desktop-only) | **8–12m** | **30–55K** |  |  |  | Making it usable without a mouse. |
| 11a | Row keyboard navigation | 8–12m | 30–55K | Sonnet | high | ✅ | Roving-tabindex row navigation — arrows, `j`/`k`, Home/End, PageUp/Down, Enter/Escape, `/` — plus the explicit ARIA roles the virtualised grid's own `display:flex` override was silently stripping. |
| 11b | ~~Card list for narrow screens~~ | ~~8–12m~~ | ~~30–55K~~ | — | — | ⛔ | Cut 2026-09-16 — desktop-only tool, mobile out of scope. See phase-11b.md. |
| **12** | **Fit histogram** | **8–16m** | **30–60K** |  |  |  | The obvious missing chart on a board whose whole premise is a fit score. |
| 12a | The histogram | 4–8m | 15–30K | Sonnet | medium | ✅ | The distribution of fit across every role, so the score has a context instead of being a bare number per row — with a dark-mode colour fix the spec's literal token assignment would have shipped inverted. |
| 12b | Brushable filter wiring | 4–8m | 15–30K | Sonnet | medium | ✅ | Click or drag a bucket to set `fit`, through the same nuqs key the slider uses — the slider stays as the precise, keyboard-accessible path; the chart is a second way to reach the same value, not a replacement. |
| **13** | **Design audit** | **8–16m** | **40–80K** |  |  | ✅ | Catching drift mechanically, before the phase-2 port doubles the surface area. |
| 13a | Mechanical checks + lint rules | 8m ✱ | 20–40K | **Haiku** | medium | ✅ | The design-system rules as a script that exits non-zero, so drift fails at the command line rather than in review. Now 13 checks. |
| 13b | A11y, dark mode, screenshot pass | 4–8m | 20–40K | Sonnet | high | ✅ | Keyboard-only pass, axe (added `@axe-core/playwright`), dark mode and forced-colors emulation, and screenshot diffs at two desktop sizes — the most defects any single phase found, all invisible to every other gate. Two findings left open on purpose, with reasons recorded (#133, #140) — neither is a deferred bug (the Open table has no row for either), so nothing here blocks the phase. |
|  | **Job board total** | **~4–6h** | **~845–1,445K** |  |  | ✅ | Done — all 32 sub-phases of the job board (phases 1–13) shipped, 11b cut (desktop-only, mobile out of scope). |

## Beyond the job board

Divided into sub-phases the same way phases 1–13 are, numbered onward from 13b. `pnpm run next`
reads these rows exactly like the job-board ones above — no separate lookup needed.

| # | What it is | Time | Tokens | Model | Effort | Done | What it does |
|---|---|---|---|---|---|:--:|---|
| **14** | **`social.html` — the posting tracker** | **35–60m** | **120–200K** |  |  | ✅ | The easy port: five views, no charts, and every patch kind the state needs (`post.set`, `idea.add/remove`, `week.set`, `chapter.set`) already exists in `patch.ts`, unused. |
| 14a | Harvest, route, Start and Playbook | 15–25m | 25–45K | Sonnet | medium | ✅ | `social-data.json` into `database/harvest/`, the five-tab `/social` shell, and the two views with no interactivity at all. |
| 14b | Idea bank — filters, panel, add-your-own | 20–35m | 40–65K | Sonnet | high | ✅ | The filterable list, the `li`/`x`/`why` detail panel (structurally `RoleSheet` again), and a real `Dialog` replacing the prototype's bare `window.prompt()`. |
| 14c | Book track — chapter grid | 10–20m | 20–40K | Sonnet | medium | ✅ | Five books' worth of per-chapter toggle buttons, wired to `chapter.set`. Independent of 14b — can run in parallel. |
| 14d | Twelve weeks — the log | 15–25m | 25–45K | Sonnet | medium | ✅ | The week-by-week shipped/result log, cross-linked into 14b's own detail panel rather than a second, independent one. |
| **15** | **Skill Analysis (`dashboard.html` → `/skill-analysis`)** | **1.5–3h** | **300–500K** |  |  | ✅ | The hard one: two hand-embedded JS blobs with no generator, a 22KB elicitation blob needing re-parsing into rows, and twelve graphics (not ten — see 15's own overview) of which eleven frozen literals ended up needing rewiring, not the three originally spotted. Named "Skill Analysis," never "dashboard," in the app itself — see 15's own naming section. Landed at exactly its 300–500K estimate. |
| 15a | Extraction — `DATA`, `CONTENT`, elicitation rows, route shell | 30–50m | 60–100K | **Opus** | high | ✅ | Pulls both blobs out of the HTML via a brace-depth extractor (not regex, not `json.loads`), splits regenerable rows from hand-authored prose, and parses the elicitation HTML into structured Q&A records instead of one opaque string. |
| 15b | Work views — Now, Queue, Moves | 20–35m | 40–65K | Sonnet | high | ✅ | The current-month status, a fully sortable 8-column queue table with a live progress summary, and the six-move checklist — Now and Queue own the interactive state (not Moves, as the spec first said), and the queue's own segmented-hours chart lives in Moves instead. |
| 15c | Read-once views — Findings, Gaps, Channels, Plan | 35–55m | 70–110K | **Opus** | high | ✅ | The scatter, the Pareto, the channel Gantt, the waffle, the 2×2 and the month strip — and **six** frozen literals rewired to live aggregates, not the two the spec named. The Findings view was missing from the spec's Build section entirely. |
| 15d | Reference I — Score, Elicit | 25–40m | 50–80K | **Opus** | high | ✅ | The dumbbell, `figMoved` rewired to `moved-scores.json`, and the elicitation record as 13 navigable blocks. `figMoved` turned out to live on Elicit, not Score — the fourth misplaced figure in phase 15. |
| 15e | Reference II — Corpus, Market, Cuts, Method | 25–40m | 50–80K | Sonnet | high | ✅ | All four remaining views, the two `ChartContainer`-frame charts the ten-graphics count missed (a 34-row grouped bar, a 6-cluster bar), and #168 closed — the source's own CSS legend names the Type A/B/C classification the missing headings needed. Also fixed a real audit-25 false positive: the check matched a doc comment's own prose. |
| 15f | Design-system and accessibility audit | 15–30m | 30–65K | Sonnet | high | ✅ | axe found 2 real component-level heading-order bugs and 2 missing page-level `h2`s, all fixed; also fixed the sweep script's own hardcoded-route-list bug (the same shape as #151, in a second tool). Everything else axe flagged is a confirmed recurrence of an already-documented boundary (#133) or the source's own content (#153/#168's class). |
|  | **Beyond-job-board total** | **~2–4h** | **~420–700K** |  |  | ✅ | Done — `social.html` (phase 14, 4 sub-phases) and the `dashboard.html`→Skill Analysis port (phase 15, 6 sub-phases) both shipped, in that order, as planned. |

---

## Split by model

Across all 41 built sub-phases (11b descoped, so not counted here) — the original 32 for the job
board plus the 9 for `social.html` and Skill Analysis. This table went stale for a while: it was
never updated when phases 14–15 were added, and still read as if only the job board existed.

| Model | Sub-phases | Tokens | What it covers |
|---|---|---|---|
| **Opus** | 11 | ~435–700K | the whole data layer, the sort adapter, the status action, the migration, and Skill Analysis's extraction + two hard "read once"/"reference" sub-phases (15a, 15c, 15d) |
| **Sonnet** | 29 | ~800–1,400K | all UI, all rendering, most tests, both design/accessibility audits, and all of `social.html` |
| **Haiku** | 1 | ~20–40K | grep-based audit checks |

**Roughly a third of the token budget needed Opus** (33–35%, depending on which end of each
range you take — up from the job-board-only 28% this table originally quoted). Effort splits
across all 41: `max` on two sub-phases (1c, 1d), `high` on 19, `medium` on 20. Nothing here
benefited from `low`.

Worth saying plainly: **Opus tokens cost more against your limit than Sonnet tokens.** The model
column matters more for the limit than the raw token column does.

---

## Three ways to spend it

**Minimum viable — you can stop here and have a working tracker.**
`1a→1e, 3a→3c, 9a→9b` · ~230–390K · 3–4h · this is the point where you mark a role applied in
Chrome, open Safari, and it is still there.

**The comfortable board.** Add `4, 5, 6, 7, 8` · +370–615K · sorting, filters, search,
virtualisation, the detail panel.

**Everything.** Add `9c, 10, 11, 12, 13` · +215–440K · migration of your existing progress,
keyboard nav, the audit. (No mobile — desktop-only tool, 11b cut.)

---

## What can run before phase 1

The dependency graph splits into **two nearly independent tracks**. They only meet at `9b`.

```
Track A — no phase 1 needed          Track B — the state layer
  3a → 3b → 3c ─┬→ 4a → 4b            1a ─┬→ 1b ─┐
                ├→ 5a → 5b → 5c            └→ 1c ─┴→ 1d → 1e
                ├→ 7a → 7b → 11a → 11b                      │
                └→ 8a ─┬→ 8b ───────────────┐               │
                       └→ 8c                │               ↓
  6a ─────────────────────────→ 6b          └──────────────→ 9a → 9b → 9c → 10
  13a → 13b                                                        ↑
                                                       (9b needs 8b AND 9a)
```

**Four sub-phases have zero dependencies: `1a`, `3a`, `6a`, `13a`.** In fact everything in
phases 3–8 and 11–13 can be built before phase 1 is written at all — only `9a` onward requires it.

| Run early | Time | Tokens | Why it is worth doing first |
|---|---|---|---|
| **13a** — audit checks as lint | 10–20m | 20–40K | Turns the design-system rules into lint *before* ten phases can drift from them. Cheapest item in the list. |
| **`pnpm refresh`** | ~10m | ~0 | Last cheap moment is before `5a` commits `620` and `6a` commits `377` as regression constants. |
| **3a → 3b** | 40–70m | 60–100K | Columns and cells. Pure rendering against data that already exists. |
| **6a** — search index | 15–25m | 25–45K | Self-contained server module, no UI dependency at all. |

### What it costs you

**`3c` is the one with a real trade-off.** It replaces `/jobs`'s honest `Empty` state — which
currently names what it is blocked on — with a table whose Status column reads `untouched` for all
860 rows and does not say why. That is arguably *less* honest than the placeholder. Either hold
`3c` until phase 1 is close, or keep a banner on the table until `9b` lands.

**`13a`'s lint rules can over-fire.** Written too strictly they will block legitimate code in
later phases. Land them as warnings first, promote to errors after phase 8.

**`pnpm refresh` breaks nothing functional**, verified:
- `/jobs`, `/method` and `/system` read `meta.json` and `jobs.json` at request time, so they
  self-update — including the priority distribution and the row counts in their ledes.
- `import_harvest.py` fails **loudly** on a bad refresh: row-count mismatch, URL mismatch,
  duplicate ids, unsafe ids. It cannot silently corrupt the harvest.
- The social pipeline's `test_design != 0` gate is **not** in the `pnpm refresh` chain, so it
  cannot trip.

What it *does* invalidate is **prose**: nine hardcoded figures in `README.md` and two doc
comments. The README is caught by the `CLAUDE.md` push rule, which is what that rule is for.

## Where to put the cheap wins

- **13a can run at any point** and is the cheapest sub-phase in the list. Running it early turns
  the design-system rules into lint, so later phases cannot drift.
- **3a–3c do not depend on phase 1.** The table reads harvest data that already exists; only the
  status column needs the db layer. If you want something visible early, this is the path.
- **`pnpm refresh` costs ~10 min and near-zero tokens**, and is best placed immediately before
  **5a** — the last moment before `620` and `377` get committed as regression constants.

---

## What breaks these numbers

**Discovery, not coding.** Phase 0 hit three unbudgeted surprises — Recharts rendering empty
`<g>` under headless capture, `react-is@16` being a red herring chased first, and pnpm 11
renaming `onlyBuiltDependencies` to `allowBuilds`. Each cost 20–40 minutes. **Assume roughly one
per two sub-phases**, and note that two of those three were found by *looking at a screenshot*,
not by a passing test.

**Subagents add 60–130K each** and are not in the table above. The two places worth one are 1c
(lock semantics) and 10b (the conflict UI) — both Opus-tier problems where a second opinion is
cheaper than a wrong answer.

**`dashboard.html` turned out to hold, not double.** This section originally flagged it as the
phase with real unknowns — the prose cannot be regenerated, the elicitation section is a 22KB HTML
blob needing re-parsing, and three of its twelve graphics have their data hardcoded in the function
body — and warned that a worse-than-expected finding could double the phase. It didn't: phase 15's
six sub-phases summed to exactly the 300–500K estimated (60–100 + 40–65 + 70–110 + 50–80 + 50–80 +
30–65K). What DID come in higher than expected was the defect count, not the token cost: not three
hardcoded literals but eleven across the phase, four separate instances of a figure assigned to the
wrong view (#154, #160, #169, and the phase spec never assigning one at all in 15c's case), and one
real bug in the design-system audit script itself (#165, #182). None of it needed a second attempt
at a sub-phase — every fix landed inside the sub-phase that found it.
