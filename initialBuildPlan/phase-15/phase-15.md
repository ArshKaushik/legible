# Phase 15 — Skill Analysis (porting `dashboard.html`)

**Estimate:** 300–500K tokens · 1.5–3h · six sub-phases
**Depends on:** phase 14 · **Unlocks:** —

## Naming: this is Skill Analysis, never "the dashboard"

The source prototype is `analysis/dashboard.html`, and every citation in this phase's specs cites
it by that literal, on-disk filename — it is read-only, never renamed, per the project's own
boundary rule. **But nothing built inside `legible/` is called "dashboard."** This is a
product-level build, not a prototype, and "dashboard" is already the generic word for the wrong
thing — the app that hosts jobs, social and this view all together is arguably the actual
"dashboard," and re-using the name for one thirteen-view assessment page invites exactly the kind
of ambiguity a shipped product can't afford. The feature this phase builds is named for what it
actually is: a skill-gap analysis. Concretely, everywhere the rest of this phase's specs say
`/dashboard`, `src/app/dashboard/`, `dashboard.json`, or a "Dashboard" nav label for the NEW code,
read:

| Concept | Name |
|---|---|
| Route | `/skill-analysis` |
| Route folder | `src/app/skill-analysis/` |
| Nav label (`src/lib/nav.ts`) | "Skill Analysis" |
| Harvest output | `database/harvest/skill-analysis.json` |
| Content folder | `database/content/skill-analysis/` |
| Extraction script | `scripts/extract_skill_analysis_data.py` |

Citations of the form `` `dashboard.html:NNNN` `` throughout this phase's files always mean the
**source prototype**, never the new route — the two are never the same word by coincidence.

## Goal

Port the 13-view assessment document — the thing the whole rebuild's thesis comes from — onto
the same system, as the **Skill Analysis** view. This is the hard one: the prose has no generator
left, one section is a 22KB HTML blob that needs re-parsing into rows, and three of its twelve
graphics have their data hardcoded in the function body rather than reading it from `DATA`.

## The one fact that resizes this phase, same as 14

**`move.set` and `check.set` already exist and already match this view's own shape.**
`arsh.skillgap.v1.` (`dashboard.html:2648`) has exactly two keys — `done` (move id → boolean) and
`checks` (month → pass/fail) — and both map onto `patch.ts:33–34` unchanged. Unlike phase 14,
there is **almost no new mapping work here** for the interactive state; every one of this
view's six checkable moves and its monthly check-ins already has a home. The one exception,
found by reading `viewPlan` rather than trusting the namespace match: the prototype keys
`state.checks` by the human-readable month label (`"Sep 2026"` — measured; abbreviated, not the full month name), not the `YYYY-MM` format
`ChecksSchema` requires — a real, if small, normalisation step, covered in 15a/15c. What phase 15
actually costs is everything else: extracting two hand-embedded JS blobs, reparsing one of them,
and rebuilding twelve SVG drawings as shadcn charts.

## Verified against the prototype — three corrections to the master plan's own numbers

The top-level build plan (this repo's own `initialBuildPlan`-adjacent planning doc) describes
`dashboard.html` as having "ten graphics… six become `ChartContainer` charts, four become framed
diagrams, and of those four, three currently have their data hardcoded." Reading every `draw*` and
`fig*` function in the file (`dashboard.html:2854–4571`) instead of trusting that count:

1. **There are at least twelve distinct visual displays, not ten.** `viewMarket`
   (`dashboard.html:3949–4018`) draws two more div-based percentage-width bar charts that the
   count above misses entirely: a grouped bar of all 34 `DATA.freq` rows (raw% outline + hard%
   solid, grouped by category) and a six-cluster bar of `DATA.clusters`. Both are genuinely
   data-driven and belong in the chart bucket, bringing the real split to **eight
   `ChartContainer` charts, four hand-built diagrams**.
2. **The "three hardcoded" charts are identified precisely**, not just counted:
   - `figSplit` (`dashboard.html:2854–2874`) — the 18-square waffle. `var can = 12, cannot = 6` on
     line 2855 are literals, not read from `DATA`.
   - `figTwoByTwo` (`dashboard.html:2877–2905`) — the quadrant diagram. `'12 skills here'` on line
     2898 is a literal string; the real value is available from `quadCounts()`
     (`dashboard.html:2772`, already computed elsewhere in the file for `drawScatter`'s own
     `aria-label`) and is never called here.
   - `figMoved` (`dashboard.html:2994–3028`) — the before/after dumbbell. All four rows (`was`/
     `now`/`why` for four named capabilities) are a literal array on lines 2995–3000. **This one is
     different from the other two**: `quadCounts()` can fix `figTwoByTwo`, but no field in `DATA`
     or `CONTENT` holds a self-reported-vs-measured score pair — this is narrative content about
     the elicitation conversation itself, not a bug in an otherwise-present data path. It needs a
     genuinely new, hand-authored content field (see 15a), not a rewiring.
3. **`figTrack` and `figDumbbell` and `figDemand` are already correctly DATA-driven** — read
   `DATA.queue`, `DATA.scatter`, and `DATA.freq` respectively — so despite being hand-built SVG
   like the three above, they carry no hidden hardcoding risk. `drawScatter`, `drawPareto`, and
   `drawChannels` are likewise already correct, and `drawPareto` explicitly comments
   `/* embedded; never recomputed here */` over its own use of `DATA.meta.pareto_boundary_index`
   (`dashboard.html:3533`) — exactly the data-integrity rule the top-level plan's visualisation
   section already states, confirmed in the one place it actually applies.

## The extraction problem, precisely

`DATA` (`dashboard.html:546–2477`) and `CONTENT` (`dashboard.html:2484–2548`) are hand-embedded JS
object literals inside the HTML file, with **no writer anywhere in the pipeline** — unlike
`jobs-data.json`/`final.json`, there is no Python script that regenerates them. Confirmed shapes:

- `DATA`: `meta`, `scatter` (35), `pareto` (18), `queue` (6), `freq` (34), `clusters` (6), `jds`
  (49), `channels` (5), `months` (6), `kills` (9).
- `CONTENT`: `moves` (6 objects, each `{id, title, html}` where `html` is a full pre-rendered
  HTML fragment including an inline `<table>`), plus roughly nineteen prose fields as full HTML
  **strings** — `gap_method`, `pareto_verdict`, `typeA`/`typeB`/`typeC`, `killlist`,
  `channels_prose` (8,316 characters), `lane`, `calendar`, `artifacts`, `scorecard_method`,
  `scorecard_moved`, `unrealised`, `liability`, `caveat`, `findings`, `corrections`,
  `elicitation` (21,972 characters — the "22KB blob"), `corpus_map`, `corpus_patterns`,
  `corpus_evolution`, `corpus_2027`, and a `categories` dict keyed by six archetype slugs
  (`A-product-designer-no-code` … `F-design-systems`), each value a full HTML page section.
- The file's own comment is explicit about why `innerHTML` is safe here:
  `dashboard.html:2283–2284`, "self-generated and never contains user input."

`DATA` is regenerable-shaped (rows, numbers) and belongs in `database/harvest/skill-analysis.json`,
same treatment as the job board's harvest. `CONTENT` has no generator and is hand-authored prose —
it belongs in `database/content/skill-analysis/`, git-tracked, per the top-level plan's own principle
that `content/` exists specifically so hand-authored material with no generator doesn't get
filed under a folder documented as disposable.

## The elicitation blob specifically

> **Corrected in 15a, after reading the whole blob rather than its first 1,500 characters.** The
> structure below is what the opening sample *looked* like; it is not what the document contains.
> Measured: 3 `<h3>` sections of which only one is a numbered batch; 13 `<h4>` blocks of which 3
> are not questions; `capability`+`demandPct`+`selfScore` present on 2 of 13; a `<blockquote>` on
> 4 of 13; a score line on 8 of 13, in four phrasings. The real record is **sections → blocks**,
> with every optional field `null` wherever the source does not state it. See `phase-15a.md`'s own
> table for the full comparison, and `skill-analysis.ts`'s `ElicitationBlock` for the shape that
> shipped.

`CONTENT.elicitation` is not free text — it has real internal structure, confirmed by reading its
first 1,500 characters: `<h3>Batch N</h3>` sections, each containing `<h4>Q# — capability name
(demand%, self-score)</h4>` blocks with `<strong>Asked:</strong>`, `<strong>Answered:</strong>`
(a `<blockquote>` of the verbatim answer), and a scored verdict paragraph. "Re-parsing into rows"
means exactly this: walking the HTML into `{ batch, question, capability, demandPct, selfScore,
asked, answered, verdict, score }` records, not treating it as one opaque string to
`dangerouslySetInnerHTML` and call done — the whole reason phase 15 exists instead of a five-minute
copy is that this structure is currently invisible to anything except a human reading the HTML.

## Views, confirmed against the prototype

`VIEWS` array at `dashboard.html:4433`, 13 entries, grouped exactly as the source groups them —
**Work** (`now`, `queue`, `moves`), **Read once** (`findings`, `gaps`, `channels`, `plan`),
**Reference** (`score`, `elicit`, `corpus`, `market`, `cuts`, `method`). Function line numbers:
`viewNow` 3078, `viewQueue` 3184, `viewGaps` 3645, `viewCorpus` 3803, `viewMarket` 3949,
`viewChannels` 4166, `viewPlan` 4213, `viewCuts` 4261, `viewMoves` 4316, `viewFindings` 4348,
`viewScorecard` 4364, `viewElicit` 4380, `viewMethod` 4394.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [15a](phase-15a.md) | Extraction — `DATA`, `CONTENT`, elicitation rows, route shell | 60–100K | — |
| [15b](phase-15b.md) | Work views — Now, Queue, Moves | 40–65K | 15a |
| [15c](phase-15c.md) | Read-once views — Findings, Gaps, Channels, Plan | 70–110K | 15a |
| [15d](phase-15d.md) | Reference I — Score, Elicit | 50–80K | 15a |
| [15e](phase-15e.md) | Reference II — Corpus, Market, Cuts, Method | 50–80K | 15a |
| [15f](phase-15f.md) | Design-system and accessibility audit for Skill Analysis | 30–65K | 15b, 15c, 15d, 15e |

`15b` through `15e` are independent of each other once `15a` lands — none shares a chart or a
`CONTENT` field with another — so they can run in any order, or in parallel if budget allows. `15f`
is last because `pnpm run audit`'s checks (18–28, `phase-13/phase-13a.md`) are only meaningful
once every new route and chart exists.

## Risks

- **This is the phase most likely to blow its own estimate.** Three genuine unknowns sit inside
  it: whether the elicitation HTML's structure is fully regular across all batches (only the
  first was read closely), whether `figMoved`'s new content field needs a schema entry or can live
  as inert prose, and how many of the 49 `jds` rows in `DATA.jds` carry fields not yet inspected.
  Budget the `subagent` line below for whichever surfaces first.
- **`figTrack`, `figDumbbell`, and the channel Gantt (`drawChannels`) have no exact Recharts mark.**
  A segmented proportional bar, a dumbbell (two dots + connecting line per category), and a
  lane-timeline are all buildable as hand-rolled SVG wrapped in `ChartContainer` for the tooltip/
  legend machinery, same as the job board's own fit histogram did for its brushable bars — but
  none is a one-line `<BarChart>`/`<ScatterChart>` swap. Do not assume Recharts has a built-in for
  any of the three.
- **Do not let `dangerouslySetInnerHTML` become the default answer for every `CONTENT` string.**
  It is the right call for the `moves` HTML fragments (already-finished tables, no further
  structure needed) and for the flat prose fields, but it is the wrong call for `elicitation`,
  which must be parsed into data — using it there would ship the exact "invisible structure"
  problem this phase exists to fix.
- Consider one design subagent before 15a if the elicitation HTML's structure turns out irregular
  across batches. Budget +60–130K, same rationale as phase 1's lock-semantics subagent.
