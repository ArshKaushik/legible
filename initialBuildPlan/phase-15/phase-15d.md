# Phase 15d — Reference I: Score, Elicit

**Depends on:** 15a · **Unlocks:** —
**Estimate:** 50–80K tokens · 25–40 min
**Run with:** `/model opus` · `/effort high`

Opus, for the same reason as 15c: `figMoved` is the one hardcoded chart with no existing data path
to rewire to, and the elicitation view is the payoff of 15a's hardest extraction step — getting
either wrong is silent, not a type error.

## Goal

The two views the prototype groups as "Reference" that carry real per-item structure: the
capability scorecard (a dumbbell chart plus five prose sections) and the full elicitation record
(35 capabilities' worth of Q&A, now parsed into rows instead of one HTML blob).

## Build

**`src/app/skill-analysis/score/page.tsx`** — `viewScorecard` (`dashboard.html:4364–4377`). Hosts:
- `figDumbbell` (`dashboard.html:2936–2966`) → `ChartContainer`. Top 16 of `DATA.scatter` by
  `hard_pct`, two dots (hollow = `leg`, filled = `cap`) joined by a line per capability — no native
  Recharts dumbbell mark; build as paired `<Scatter>` series plus a connecting line layer, or hand-
  rolled SVG in `ChartContainer` if Recharts fights the pairing. Truncates capability names over 26
  characters with an ellipsis (`dashboard.html:2954`) — carry this forward or replace it with a
  `title`/tooltip on overflow, but don't silently drop long names.
- `figMoved` (`dashboard.html:2994–3028`) → hand-built diagram, **rewired to
  `database/content/skill-analysis/moved-scores.json`** (15a's new content file), not the literal array
  still sitting in the prototype's function body. This is the one hardcoded chart phase 15's
  overview flags as having no existing data-path fix — confirm the extraction actually produced
  usable rows before building against them.
- The five prose sections in order (`scorecard_method`, `scorecard_moved`, `unrealised`,
  `liability`, `caveat`), each from its own file in `database/content/skill-analysis/`.

**`src/app/skill-analysis/elicit/page.tsx`** — `viewElicit` (`dashboard.html:4380–4393`, read in full —
not yet read during planning). This is where 15a's parsed `elicitation.json` gets consumed: render
it as structured blocks rather than a single `dangerouslySetInnerHTML` of the whole blob.

**Build against the shape 15a actually found, not the one this bullet first described.** It said
"one per Q&A record — batch header, capability + demand% + self-score, asked/answered/verdict,
score badge… group by `batch`, in batch order". Measured, that is not available:

- There is no `batch` field. The record is `{ preamble, sections[] }` with **3** sections, only
  one of which is a numbered batch; group by `section.heading`, in document order.
- Each section holds `blocks[]` — 13 in total, each with `heading`, `headingHtml` and verbatim
  `html`. Render `headingHtml` where the heading is shown, not `heading`: 2 of the 13 carry
  `<strong>` the plain form drops.
- `questionId` (10 of 13), `capability`/`demandPct`/`selfScore` (**2** of 13), `score` (8 of 13)
  and `hasVerbatimAnswer` (4 of 13) are all `null`/`false` where the source says nothing. A card
  design that assumes every block has a capability and a score badge will render eleven mostly
  empty cards — design for the block that has only a heading and prose, and treat the metadata as
  enrichment.
- The 3 blocks with no `questionId` are narrative, not malformed: "The answer that actually
  matters landed under the wrong question", "Scores set by this pass" (a table), "One observation
  logged with a caveat".

The record count is already asserted twice — by the extraction script at write time and by
`skill-analysis.test.ts` against the committed file — so there is no manual `<h4>` count to
repeat here. (The count in 15a's own Verify block used `grep -c`, which counts LINES not matches
and would also have swept up `<h4>`s from `categories`; the committed assertions are the reliable
form.)

## Done means

`figDumbbell` renders the correct top-16 subset in the correct order; `figMoved` reads from the
new content file, not a copy of the old hardcoded array; the elicitation view renders every parsed
record as a distinct, navigable card rather than one opaque HTML block, and batch grouping matches
the source document's own `<h3>Batch N</h3>` boundaries.

## Verify

```bash
pnpm exec vitest run src/app/skill-analysis/score src/app/skill-analysis/elicit
pnpm exec tsc --noEmit
# spot-check: pick 3 elicitation records at random, compare rendered asked/answered/verdict
# text against the corresponding <h4> block in analysis/dashboard.html byte for byte
```

## Built — annotations against the spec

Logged as #169–#175 in `initial-build-plan-bug-report.md`.

**`figMoved` is not on the Scorecard view.** `figMoved()` is called from `viewElicit`
(`dashboard.html:4389`) and nowhere else; `viewScorecard` hosts exactly one graphic,
`figDumbbell`. **Fourth instance** of a spec placing a figure in the wrong view (cf. #154, #160).
Everything else in the spec's description of both views checked out.

**The spec's corrected elicitation shape is exactly right** — 3 sections, 13 blocks, 10 with a
`questionId`, 2 with capability/demand/self-score, 8 with a `score`, 4 with a verbatim answer, 2
with a `<strong>` in `headingHtml` that the plain `heading` drops. Every count verified against
the committed file, and the whole record verified byte-for-byte against
`analysis/dashboard.html` (the spec's own Verify step, done for all 13 blocks rather than 3).
That check needed care: a naive `<h4>` split shows two "mismatches" which are exactly the
following section's heading and lead, correctly hoisted to the section level by the parser.

**What the ragged metadata is actually for.** The spec says to "treat the metadata as
enrichment", which reads as "render it where present" — and doing that prints the document
twice. Measured: all 8 `score` strings still sit verbatim inside `html` (the 15a extraction is
non-destructive, which is what makes its lossless-reassembly guard possible), all 10
`questionId`s are the first thing in their own heading, `capability`/`demandPct`/`selfScore` are
parsed OUT of the heading that still states them, and `hasVerbatimAnswer` is derived from a
`<blockquote>` the body renders anyway. So the parsed fields are **structure, not content**:
they earn the anchors, the index and the record summary, and nothing else. Each block renders as
a heading plus its body.

**Frozen literals retired** (the spec named one; there were five):

| Literal | Source | Now derived from |
|---|---|---|
| `figMoved`'s four-row array | `:2995–3000` | `moved-scores.json` (the spec's one) |
| `'Three went up… One went down'` | `:3027` | the rows' own directions |
| `'Four scores changed'` (aria) | `:3004` | `rows.length` |
| `'The 16 skills employers ask for most'` | `:2964` | the filtered row count |
| `'35 skills, each scored twice'` | `:4368` | `scatter.length` |

**Two source defects the port had to take a position on:**

- **`viewElicit`'s claim contradicts its own chart.** The claim says "Two scores went up… Two
  stayed put" (`:4387`) directly above a figure captioned "Three went up… One went down"
  (`:3027`) — and the data says 3 up, 1 down, 0 held. Deriving both makes the contradiction
  unrepresentable. Fixing it then exposed the source's redundancy (two near-identical count
  sentences stacked), so the count is stated once, in the page's claim, and the figure's caption
  says how to read the chart.
- **`figDumbbell` hides half its own markers.** It draws the hollow dot first and then covers it
  with a filled dot of the same 4.6 radius; 8 of the 16 rows score equal on both axes, so in the
  source "both at 3" is indistinguishable from "only capability known at 3". Ported with the
  filled dot first and the ring one unit wider.

**Also fixed here, found by probing rather than by a gate:** the Elicitation nav read-time left
the 13 block headings out of its word count (113 of 3104 words). Both totals round to 14
minutes, so the badge was never wrong — but it now reproduces the prototype's own count exactly.
And `assertSkillAnalysisIntegrity` had no checks at all for the two content files these views
read; it now validates both, each negative-tested.
