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
