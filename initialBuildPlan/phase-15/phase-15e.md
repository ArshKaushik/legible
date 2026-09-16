# Phase 15e — Reference II: Corpus, Market, Cuts, Method

**Depends on:** 15a · **Unlocks:** —
**Estimate:** 50–80K tokens · 25–40 min
**Run with:** `/model sonnet` · `/effort high`

Sonnet here rather than Opus: every chart in this sub-phase is confirmed already DATA-driven with
no hardcoding to catch (unlike 15c/15d) — the risk here is missed charts, not wrong data, and the
overview's own correction already found the two `viewMarket` misses that a spec written before
this investigation would have skipped.

## Goal

The four remaining "Reference" views — and the two extra charts phase 15's overview found that
the master plan's original "ten graphics" count missed entirely.

## Build

**`src/app/skill-analysis/corpus/page.tsx`** — `viewCorpus` (`dashboard.html:3803–3948`, read in full —
not yet read during planning). Uses `DATA.jds` (49 rows).

**`src/app/skill-analysis/market/page.tsx`** — `viewMarket` (`dashboard.html:3949–4018`, already read in
full during planning). Hosts **two `ChartContainer` charts the top-level plan's own graphics count
never named**:
- A grouped bar of all 34 `DATA.freq` rows, grouped by `r.group` in the prototype's own sort order
  (groups ranked by their own max `hard_pct`, `dashboard.html:3965–3970` — not alphabetical), each
  row showing both `raw_pct` (outline) and `hard_pct` (solid) as two overlaid bars
  (`dashboard.html:3986–3987`). This is the largest single chart in Skill Analysis by row count and
  was missing from the master plan's inventory entirely.
- A six-bar chart of `DATA.clusters`, sorted by `n` descending, each bar's width relative to the
  largest cluster (`dashboard.html:4001–4012`).

Both were previously counted as "div-based percentage bars," not `ChartContainer` charts — treat
them as real charts here (they have a scale, per the top-level plan's own form-choice rule) rather
than porting the raw `<div style="width:N%">` pattern forward.

**`src/app/skill-analysis/cuts/page.tsx`** — `viewCuts` (`dashboard.html:4261–4280`, already read in
full during planning). Hosts `figDemand` (`dashboard.html:3031–3062`) → `ChartContainer` horizontal
bar, a curated 7-capability subset of `DATA.freq` (not the full 34 — confirm the `pick` array,
`dashboard.html:3032–3033`, still matches current data before hardcoding that list forward) with a
"zero of 49" dead-stop treatment for capabilities at 0%. Below it, `DATA.kills`' nine cut items as
plain item/reason rows — no chart, just a list (`dashboard.html:4273–4278`).

**`src/app/skill-analysis/method/page.tsx`** — `viewMethod` (`dashboard.html:4394–4527`, read in full —
not yet read during planning; note this is a **different** `/method` route than the job board's
existing `src/app/method/page.tsx` — confirm the nav slug doesn't collide before wiring it).

## Done means

All four views render against real data; the two `viewMarket` charts render as `ChartContainer`
charts with the same tooltip/legend/table-view treatment every other chart in the app gets, not as
a leftover `<div style="width">` pattern; `figDemand`'s curated 7-capability list is verified
against current `DATA.freq`, not assumed frozen from the prototype's own hardcoded picks.

## Verify

```bash
pnpm exec vitest run src/app/skill-analysis/corpus src/app/skill-analysis/market \
  src/app/skill-analysis/cuts src/app/skill-analysis/method
pnpm exec tsc --noEmit
# look at /skill-analysis/market directly — the 34-row grouped bar is the densest chart
# in the app and is exactly the kind of thing a screenshot catches that an assert won't
```
