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

**`scripts/extract_skill_analysis_data.py`** (new). Do not attempt a regex-based extraction; a
brace-depth counter that respects string literals (quotes, escapes) is the only reliable way to
find each blob's exact `{`...`}` span. This is a one-time extraction script, run and committed,
not part of the `refresh` chain — there is nothing to refresh, since the source HTML doesn't
change.

> **Corrected after measuring.** This spec originally said `DATA` and `CONTENT` were "JS object
> literals with unquoted keys and single-quoted strings" that `json.loads` could not read, and to
> hand the spans to a node evaluator instead. **Both blobs are valid JSON** — quoted keys,
> double-quoted strings (`dashboard.html:546`, `:2484`). The claim was a misdiagnosis of a
> slicing bug during planning, where a span that accidentally included `var CONTENT =` or a
> trailing `;` failed to parse and the parser got blamed. Use `json.loads`, and use it
> *because* it is stricter: if the brace matcher ever returns a subtly wrong span, a JSON parser
> fails loudly where `eval` would happily accept the fragment. A node evaluator IS still needed,
> for two narrower things: `figMoved`'s own `var rows = [...]` literal (genuinely JS — unquoted
> keys, single quotes) and running the prototype's `scatterLayout()`.

Writes two outputs:

- **`database/harvest/skill-analysis.json`** — `DATA` reshaped: `meta`, `scatter`, `pareto`, `queue`,
  `freq`, `clusters`, `jds`, `channels`, `months`, `kills`, plus **three** computed fields:
  - `months[].key` (`YYYY-MM`, derived from `months[].m`, which is `"Sep 2026"` — the
    ABBREVIATED month, not `"September 2026"` as this spec first said, and the exact form the
    top-level plan names as the one that must never reach `state.json`). `viewPlan` (15c) keys
    `check.set` by the raw label today, which is what `ChecksSchema`'s regex (`schema.ts:103`)
    rejects; normalising once here means no view re-derives it.
  - `scatter[].x`/`y` — the deterministic collision-layout coordinates. `DATA.scatter` does
    **not** carry these: `scatterLayout()` derives them at render time from `hash32`
    (`dashboard.html:2793`). The top-level plan requires jitter "precomputed in the data step"
    and "never re-derived in a render callback", and 15c's spec says to *confirm* the data
    carries them — neither is satisfiable unless this phase computes them, so it does, by
    running the prototype's own `scatterLayout()` through node rather than reimplementing a hash
    in Python.
  - `meta.thresh` — the quadrant threshold, `2.5` (`dashboard.html:2769`), carried so no view
    guesses it from a label.

  Treat the file as disposable/regenerable in principle (it goes under `harvest/`), even though
  in practice its only "generator" is this extraction script — consistent with the top-level
  plan's own precedent for `newgrad.json`/`funded.json`, which are also extraction outputs of a
  process with no re-run path, not code.
- **`database/content/skill-analysis/`** — every `CONTENT` field that is prose, one file per field
  (`moves.json` for the six `{id, title, html}` objects, `categories.json` for the six-key dict,
  and one file each for the ~19 flat string fields — `gap-method.html`, `pareto-verdict.html`,
  etc., named by kebab-casing the original key). Git-tracked, never regenerated automatically.

**Elicitation parsing** — a separate step, because it is qualitatively different work from the
other `CONTENT` fields. This spec told the builder to check more than the first batch for
structural drift before committing to a shape. That check ran, and **the assumed shape was
wrong**, so here is what the document actually contains:

| Assumed | Measured |
|---|---|
| `<h3>Batch N</h3>` sections | 3 `<h3>`s, and only ONE is "Batch 1" — the others are narrative ("The questions I asked closed", "Q1 and Q6 reopened and re-answered"). No Batch 2 or 3 exists, so a numbered `batch` field would be invented data |
| every `<h4>` is a question | 13 `<h4>`s, 10 `Q`-prefixed, **3 not questions at all** |
| `capability`, `demandPct`, `selfScore` per block | both `(N% hard demand)` and `Self-scored M` appear on **2 of 13** |
| `<blockquote>` verbatim answer per block | **4 of 13**, and the lead-in varies: `Asked:` / `Answered:` / `You answered:` / `Gave:` |
| one verdict paragraph carrying the score | a score line on **8 of 13**, in four phrasings; two blocks put the score in the HEADING instead |
| prose only | some blocks carry `<ol>`/`<ul>`/`<table>`; one is only a table |

So the record is **sections → blocks**, not a flat array of uniform Q&A rows: every block carries
`heading`, `headingHtml` and verbatim `html`, and `questionId`/`capability`/`demandPct`/
`selfScore`/`score` are populated **only where the source states them**, `null` otherwise.
Nothing is inferred to fill a column.

Two details that only surface once you build it: slice on heading tags by INDEX rather than with
a capturing regex, so inner HTML survives byte-exactly; and store `headingHtml` as well as the
stripped `heading`, because 2 of the 13 headings carry `<strong>` that the plain form silently
drops. The parser asserts its own output reassembles to the source — that assertion is what
caught the dropped markup, which no count-based check could see.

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
  const b=e.sections.flatMap(s=>s.blocks); \
  console.assert(e.sections.length===3 && b.length===13, 'elicitation shape mismatch')"
pnpm exec vitest run src/lib/skill-analysis.test.ts src/lib/skill-analysis-nav.test.ts
pnpm exec tsc --noEmit
```

> The original verify step here was `grep -c '<h4>' analysis/dashboard.html`, cross-checked by
> eye. That is unreliable twice over: `grep -c` counts LINES containing a match rather than
> matches (the whole blob sits on few lines), and `dashboard.html` contains `<h4>`s outside the
> elicitation field — `categories` alone has several. The reliable form is asserting against the
> extracted field itself, which both the script and the test suite now do.

---

## Built — annotations against the spec

Done. Gates: `typecheck 0 · lint 0 (4 known incompatible-library warnings, pre-existing) ·
test 701/701 · audit 13/13 (now 27 routes, was 7) · build 0`.

**This sub-phase found nine defects, six of them this plan's own claims about the source
document** — the reason it was budgeted Opus. All nine are written up in the bug report's
Phase 15a section (#145–#153); the three that changed the shape of the work:

- **The elicitation record is not a uniform Q&A table** (#147). The assumed
  `{batch, question, capability, demandPct, selfScore, asked, answered, verdict, score}` is
  unfillable: `capability`+`demandPct`+`selfScore` appear together on 2 of 13 blocks, a verbatim
  answer on 4 of 13, a score line on 8 of 13, and 3 blocks are not questions at all. Shipped as
  `{preamble, sections[{heading, lead, blocks[]}]}` with every optional field `null` where the
  source is silent. 15d's spec is corrected to build against that.
- **`DATA` and `CONTENT` are valid JSON** (#145), not the "JS object literals with unquoted keys"
  this spec asserted. Parsed with `json.loads` *because* it is stricter than `eval` — a subtly
  wrong brace-matched span fails loudly instead of evaluating to something plausible.
- **The scatter carries no jitter** (#148), so 15c's instruction to "confirm `DATA.scatter`
  carries pre-jittered coordinates" could only ever fail. 15a now precomputes `x`/`y` by
  extracting the prototype's own `hash32`/`unitOf`/`scatterLayout` **by name** and running them
  through node — the authoritative algorithm rather than a TypeScript port of a hash, which is
  the same reasoning `import_harvest.py` used for `legacy_key`.

### The extraction refuses to be lossy

Beyond row-count asserts, the script proves its own elicitation parse is lossless: it
reassembles every parsed part in order and diffs against the source. That check is what caught
the first version silently dropping `<strong>` inside 2 of the 13 headings — 34 characters, with
every count still correct. Negative-tested by reverting the fix. Nine other guards were each
negative-tested by injecting the violation into a copy of the source (row count, h3/h4 count,
month label, unhandled structured field, `figMoved` row count, duplicate capability names,
a corrupted span), and two near-misses confirmed to survive (unmutated source, a heading whose
text changes while counts hold).

### Fidelity, checked rather than assumed

All 21 prose fragments round-trip byte-exactly; `moves`/`categories` round-trip exactly; the
harvest's keys are `DATA`'s keys with exactly the three documented additions and every untouched
array identical. The nav's read-times reproduce all nine of the prototype's own `readMins`
figures (2/3/6/2/3/14/2/4/1) — including Elicitation's 14 minutes, computed here from the
*parsed* record while the prototype computes it from the *raw string*, which is a second, independent
check that the parse lost nothing.

### Two things the shell got right only after being wrong

- The view table first conflated "prose a view renders" with "prose the nav times", so Cuts
  showed "1 min" where the prototype shows "9" (#150). The source keeps those separate —
  `withProse`/`proseBlock` calls versus `mins:` declarations — and so does the table now, as
  `prose` and `readTime`. Writing that test also recovered `artifacts` and `corrections`, which
  reach their views (Moves, Method) through direct `proseBlock()` calls rather than the VIEWS
  array and had been dropped entirely.
- Audit check 26 was checking 7 of 9 nav routes and reporting "every nav route returns 200"
  (#151). It is now derived from the three nav tables — 27 routes — with the count in its own
  label so a future narrowing is visible.

### Verify — live

```
typecheck 0 · lint 0 · test 701/701 (39 new) · audit 13/13 over 27 routes · build 0
all 14 /skill-analysis routes present in the build output; /skill-analysis redirects to /now
nav badges match the prototype exactly: 8 read-times, 3 counts (Queue 6, Moves 6, Cuts 9),
  2 bare labels (Now, Method)
gitignore boundary confirmed: harvest/skill-analysis.json IS ignored (disposable),
  content/skill-analysis/ is NOT (git-tracked, no generator)
a missing prose file returns 500, not a silently blank section
screenshots: /skill-analysis/now and /elicit at 1440px and 1024px, light and dark
```
