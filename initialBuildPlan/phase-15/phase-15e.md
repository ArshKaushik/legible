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

## Built — annotations against the spec

Logged as #176–#181 in `initial-build-plan-bug-report.md`. This sub-phase also owned #168
(the deferred Diagnosis heading defect from 15c) — closed here, see below.

**Closing #168, this phase's carried-forward bug.** `type-a.html`/`type-b.html`/`type-c.html`
render with no heading at all in the source (`typeA`/`typeB` open straight on a `<table>`;
`typeC` opens mid-sentence with an orphaned ", and unmovable by either axis"). The classification
is real and sourced, not invented: the document's own top-of-file CSS comment names it —
"`--leg` LEGIBILITY axis (Type B). 12 gaps, 70% of mass." / "`--cap` CAPABILITY axis (Type A). 6
gaps, 30% of mass." (`dashboard.html:36–37`) — and the row counts match exactly (`type-a.html`
6 data rows, `type-b.html` 12). Fixed in `gaps/page.tsx` (a 15c file, touched here because the
Open table assigns the bug to this phase regardless of which sub-phase built the page), with a
test pinning the row counts against the live axis split so the titles can't silently drift from
the data again.

**Two charts the top-level plan's original inventory missed entirely**, per the spec's own
framing: the 34-row grouped frequency bar and the 6-cluster bar in `viewMarket`. Both were
"div-based percentage bars" in the old accounting; both now sit in the shared `Figure` frame with
a claim/note/table-view, same as every other graphic. Neither uses `ChartContainer`'s `<Bar>` —
overlaying two bars from a shared x=0 origin (solid "hard" inside outline "any") is a bullet-chart
shape Recharts' grouping/stacking model does not produce; hand-rolled `<svg>` in the `Figure`
frame instead, the same choice `MoveTrack` and `ChannelTimeline` made for their own no-native-type
cases.

**`DATA.clusters` genuinely is not pre-sorted** — it ships in archetype-letter order (A–F);
the spec's "sorted by n descending" was real work (`sortClustersByCount`), not a description of
data already in that shape. Verified before assuming either way.

**A second embedded-content miss, one phase later than #169's.** `viewMethod`'s "What the
pipeline had to solve" disclosure is hand-typed HTML literally inside the JS function body
(`dashboard.html:4409–4427`) — not part of `CONTENT` or `DATA`, so 15a's extraction never touched
it (it only pulled fields those two blobs actually contain). Lifted here into
`database/content/skill-analysis/pipeline-notes.html`, verified byte-for-byte, for the same reason
`figMoved`'s literal array became `moved-scores.json` in 15d.

**A self-caught audit false-positive.** Check 25 (`isAnimationActive={false}` on every chart mark)
matched a doc comment's own prose — `` `<Bar>` grouping places multiple series... `` inside
`freq-chart.tsx`'s reasoning for NOT using `<Bar>` — and failed the build over text that was never
JSX. Fixed at the root: the check now strips comment lines before matching (the same filter
`scan()` already applies to every OTHER check), rather than reworking the prose to dodge it.
Negative-tested: still fails a real un-animated `<Bar>`, still passes the real chart files.

**The corpus table overflowed by 121px at 1024px** (scrollable, not silently clipped — the
container is `overflow-x-auto`) because `hidden lg:table-cell` on Seniority/Code shows those
columns AT exactly 1024px (the breakpoint means "visible at or above"). Moved to `xl:table-cell`,
the first breakpoint actually hidden at that width.

**`CONTENT.categories` (the six archetype write-ups 15a extracted into `categories.json`) is
never rendered by any view in the source** — `grep`ing the whole file for `.categories`/
`getCategor` returns nothing. Not a bug: it is genuinely unused content in the prototype, and none
of phases 15a–15e's Build sections ask for a consumer. `getCategories` therefore has no call site
anywhere in this app, which is expected rather than a miss — noted here so phase 15f's audit does
not have to rediscover it as unused code.
