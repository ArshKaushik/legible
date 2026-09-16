# Phase 15a — Extraction: `DATA`, `CONTENT`, elicitation rows, route shell

**Depends on:** nothing · **Unlocks:** 15b, 15c, 15d, 15e
**Estimate:** 60–100K tokens · 30–50 min
**Run with:** `/model opus` · `/effort high`

This is the Opus sub-phase in this phase, for the same reason phase 1's schema and reducer work
was: a mistake here is foundational (every later sub-phase reads what this one writes) and
silent (a wrong extraction doesn't crash, it just quietly disagrees with the source document).

## Goal

Get the two hand-embedded JS blobs and the elicitation HTML out of `dashboard.html` and into
`database/harvest/` and `database/content/`, correctly split by which one is regenerable, and
stand up the 13-view route shell.

## Build

**`scripts/extract_skill_analysis_data.py`** (new). `dashboard.html` is not valid JSON — `DATA` and
`CONTENT` are JS object literals with unquoted keys and single-quoted strings. Do not attempt a
regex-based extraction; a brace-depth counter that respects string literals (quotes, escapes) is
the only reliable way to find each blob's exact `{`...`}` span, then hand that span to a JS
evaluator (e.g. shell out to `node -e "console.log(JSON.stringify(eval('(' + blob + ')')))"` after
stripping the trailing `;`) rather than `json.loads`, since the source is JS, not JSON. This is a
one-time extraction script, run and committed, not part of the `refresh` chain — there is nothing
to refresh, since the source HTML doesn't change.

Writes two outputs:

- **`database/harvest/skill-analysis.json`** — `DATA` reshaped: `meta`, `scatter`, `pareto`, `queue`,
  `freq`, `clusters`, `jds`, `channels`, `months`, `kills`. Add one field `months[].key`
  (`YYYY-MM`, derived from the existing human-readable `months[].m`, e.g. `"September 2026"` →
  `"2026-09"`) — `viewPlan` (15c) keys `check.set` by the raw label today, which is exactly the
  format `ChecksSchema`'s regex (`schema.ts:103`) rejects; extracting the normalised key once here
  means every consumer reads it pre-computed instead of re-deriving it per render. Treat this as disposable/regenerable in
  principle (it goes under `harvest/`), even though in practice its only "generator" is this
  extraction script — consistent with the top-level plan's own precedent for `newgrad.json`/
  `funded.json`, which are also extraction outputs of a process with no re-run path, not code.
- **`database/content/skill-analysis/`** — every `CONTENT` field that is prose, one file per field
  (`moves.json` for the six `{id, title, html}` objects, `categories.json` for the six-key dict,
  and one file each for the ~19 flat string fields — `gap-method.html`, `pareto-verdict.html`,
  etc., named by kebab-casing the original key). Git-tracked, never regenerated automatically.

**Elicitation parsing** — a separate step, because it is qualitatively different work from the
other `CONTENT` fields (see phase 15's own "elicitation blob" section for the exact target shape).
Parse `CONTENT.elicitation`'s HTML into `database/content/skill-analysis/elicitation.json`: an array of
`{ batch, question, capability, demandPct, selfScore, asked, answered, verdict, score }` records.
**Before assuming the shape found in the first batch holds for all of them**, check at least two
more batches for structural drift (a missing `<blockquote>`, a verdict paragraph split across two
`<p>` tags, etc.) — this is exactly the kind of thing a spec would get wrong if it trusted the
first sample, and it's cheap to check now versus expensive to discover mid-15d.

**`figMoved`'s new content field** — the before/after capability-score table
(`dashboard.html:2995–3000`) has no existing home in `DATA` or `CONTENT`. Add it as
`database/content/skill-analysis/moved-scores.json`: the same four `{ capability, was, now, why }`
rows, hand-carried out of the function body verbatim (this is a content-extraction problem, not a
new-data problem — the four rows aren't wrong, they're just trapped in a `.tsx`-equivalent
function body the way the other three hardcoded charts were).

**Route shell** — `src/lib/nav.ts` gains `/skill-analysis`, labelled **"Skill Analysis"** in the
nav — not "Dashboard" (see phase 15's own naming section for why). `src/app/skill-analysis/layout.tsx`
holds the 13-view nav in the three named groups (Work / Read once / Reference), same visual
pattern as phase 14's five-tab nav for `/social`. Each of the 13 views gets a route stub;
15b–15e fill them in.

## Done means

`node -e` loads both JSON outputs without throwing; `skill-analysis.json`'s array lengths match the
prototype's measured counts (35/18/6/34/6/49/5/6/9); `elicitation.json`'s record count matches a
manual count of `<h4>` tags in the source blob; all 13 route stubs return 200.

## Verify

```bash
node -e "const d=require('./database/harvest/skill-analysis.json'); \
  console.assert(d.scatter.length===35 && d.pareto.length===18 && d.queue.length===6 && \
    d.freq.length===34 && d.clusters.length===6 && d.jds.length===49 && \
    d.channels.length===5 && d.months.length===6 && d.kills.length===9, 'DATA shape mismatch')"
node -e "const e=require('./database/content/skill-analysis/elicitation.json'); \
  console.log(e.length, 'elicitation records')"
grep -c '<h4>' /path/to/analysis/dashboard.html   # cross-check against the record count above
pnpm exec tsc --noEmit
```
