# Phase 15c — Read-once views: Findings, Gaps, Channels, Plan

**Depends on:** 15a · **Unlocks:** —
**Estimate:** 70–110K tokens · 35–55 min
**Run with:** `/model opus` · `/effort high`

Opus here, not Sonnet: this sub-phase carries three of the four hand-built diagrams — including
both charts identified as hardcoded — and the trap is exactly the kind a plausible-looking answer
gets wrong (rewiring `figSplit`/`figTwoByTwo` to real data without noticing they must still agree
with `quadCounts()`'s own consistency check, `dashboard.html:2759–2764`).

## Goal

Skill Analysis's actual analytical core: the capability scatter, the Pareto ranking, the five-route
channel timeline, and the month-by-month plan — four views the prototype groups as "read once"
because they're the argument, not a reference you return to.

## Build

**`src/app/skill-analysis/gaps/page.tsx`** — `viewGaps` (`dashboard.html:3645–3724`, read in full).
Hosts three graphics:
- `drawScatter` (`dashboard.html:3328–3514`) → a `ChartContainer` scatter chart. `DATA.scatter`
  (35 points), axes 0–4 both, a shaded quadrant rect for the bottom-right region.
  **Resolved in 15a, so this bullet's two open questions are closed:** `THRESH` is `2.5`
  (`dashboard.html:2769`) and now ships as `meta.thresh`, so nothing guesses it; and the jitter
  is precomputed as `scatter[].x`/`y` by running the prototype's own `scatterLayout()`. The
  source data did NOT carry coordinates — this bullet asked the builder to "confirm" something
  that was not true until 15a made it true. Read `x`/`y`; never recompute them, and never plot
  `cap`/`leg` directly or 7 collision groups will draw as single points.
- `drawPareto` (`dashboard.html:3515–3644`, only its first 50 lines were read during planning —
  read the rest before building) → a `ChartContainer` combo chart, bars (`mass`) + line
  (cumulative `%`) on one axis per the top-level plan's "no dual-axis" rule. `bi = DATA.meta.
  pareto_boundary_index` (`dashboard.html:3533`) stays embedded, never recomputed — the source
  file's own comment already says why (float accumulation gives 79.999% where the data says 80.0).
- `figTwoByTwo` (`dashboard.html:2877–2905`) → hand-built diagram, **rewire the hardcoded `'12
  skills here'` label** (line 2898). 15a verified the rewiring target against the real data:
  filtering `scatter` at `meta.thresh` gives `tr 14 / br 12 / tl 3 / bl 6` (total 35), so the
  bottom-right count IS 12 and the literal is currently correct-but-frozen. A 3-line pure
  `quadCounts(scatter, thresh)` in TypeScript is the right home for it — no hash, no seeded
  randomness, trivially unit-testable — rather than precomputing counts into the harvest, where
  they would become a stale denormalisation of `scatter`.
- **`figSplit`'s literals are derivable too**, which 15a checked while it was in there:
  `var can = 12, cannot = 6` (`dashboard.html:2855`) is exactly `pareto` grouped by `axis` —
  measured `{legibility: 12, capability: 6}`, 18 squares. So both of the quadrant/waffle
  hardcodings resolve to live aggregates; only `figMoved` needed new content (`moved-scores.json`,
  written by 15a).

Also hosts `scatterTable()`/`paretoTable()` (`dashboard.html:3726` onward) — the disclosed full
data tables behind the charts, matching the `tableView` pattern `Figure` already gained in phase
13b for exactly this purpose. Reuse it; do not reinvent a second disclosure mechanism.

**`src/app/skill-analysis/channels/page.tsx`** — `viewChannels` (`dashboard.html:4166–4212`). Hosts
`drawChannels` (`dashboard.html:4022–4165`, only its first 45 lines were read during planning —
read the rest). Five lanes (`DATA.channels`) across a month axis (`DATA.months`) — a Gantt-style
timeline with no native Recharts chart type; build as hand-rolled SVG lanes wrapped in
`ChartContainer`, same treatment as `figTrack` in 15b.

**`src/app/skill-analysis/plan/page.tsx`** — `viewPlan` (`dashboard.html:4213–4258`, read in full during
planning). Hosts `figTimeline` (`dashboard.html:2969–2990`) plus a per-month checkpoint row with
two toggle buttons ("Passed" / "Missed"); clicking the already-active one clears it, clicking the
other sets it (`dashboard.html:4241–4250`) — preserve this click-to-clear behaviour, it is not a
simple radio group.

**Real key-format mismatch to fix, not carry forward.** `viewPlan` keys `state.checks` by
`m.m` — the human-readable label (`"Sep 2026"` — measured, abbreviated; `dashboard.html:4227,4245–4246`), not
`YYYY-MM`. This is exactly the failure mode `ChecksSchema`'s own regex
(`schema.ts:103`, `/^\d{4}-(0[1-9]|1[0-2])$/`) exists to reject — and exactly the reasoning the
top-level plan gives for that choice ("a display label as a primary key sorts wrong and breaks if
the formatter changes"). `check.set`'s `month` argument must be the normalised `YYYY-MM` form,
derived from `DATA.months[].m` at the view layer (or better, added as a field during 15a's
extraction so every consumer gets it pre-normalised rather than re-parsing the label per render).
A raw `dispatch({kind:'check.set', month: m.m, ...})` will fail schema validation the first time
it reaches the server.

## Done means

All four views render against real `database/harvest/skill-analysis.json` data; `figTwoByTwo`'s
rendered count matches `quadCounts()`'s own computation live (not a copy-pasted number that will
drift the next time the harvest refreshes); every chart has a `Figure` `tableView` disclosure
behind it, consistent with the accessibility requirement phase 13b already established app-wide.

## Verify

```bash
pnpm exec vitest run src/app/skill-analysis/gaps src/app/skill-analysis/channels src/app/skill-analysis/plan
pnpm exec tsc --noEmit
# look at /skill-analysis/gaps and /skill-analysis/channels directly, in both color modes —
# three of the four graphics here are hand-rolled SVG with no type system catching a bad axis
```

## Built — annotations against the spec

Logged in full as #159–#168 in `initial-build-plan-bug-report.md`.

**Three factual errors in the spec above**, all caught by reading the source before building:

- **Findings has no Build entry at all**, despite being named in the phase title. It is a real
  view (`viewFindings`, `dashboard.html:4348–4361`) and it was still a `ViewStub`. Built.
- **`figSplit` and `figTwoByTwo` are not in the Diagnosis view.** Both are called from
  `viewFindings` (`:4357–4358`); `viewGaps` calls neither. `grep -n 'figTwoByTwo()'` shows one
  call site. This is the third time a spec has put a figure in the wrong view (cf. #154).
  Diagnosis hosts exactly two graphics, the scatter and the Pareto.
- **The scatter's domain is −0.72 to 4.72, not "axes 0–4 both"** (`:3335`). 0–4 is only the
  visible TICKS; the margin is what the four corner quadrant labels occupy, and a jittered point
  already reaches x = 4.191, which a [0, 4] domain would clip.

**Frozen literals retired** (the spec named two; there were six):

| Literal | Source | Now derived from |
|---|---|---|
| `var can = 12, cannot = 6` | `:2855` | `axisSplit(pareto)` |
| `'12 skills here'` | `:2898` | `quadCounts(scatter, thresh).br` |
| `"80% of gap mass takes 10 of 18 gaps"` | `:3708` | `pareto_boundary_index + 1`, `pareto.length` |
| `segW * 3.5` decision line | `:2984` | `reweightMarker(months)` + `monthPosition` |
| `'15 Dec — decide whether to change tack'` | `:2988` | the same month item |
| `'September 2026 to February 2027'` | `:2973` | `monthLongLabel(months[0]/[n-1])` |

Plus `.replace(' 2026','').replace(' 2027','')` (`:2980`), which stops stripping the year the
moment the plan reaches 2028, replaced by `monthAbbrev`.

**The trap the spec flags is real, and is now checked rather than trusted.**
`assertSkillAnalysisIntegrity` adopts the source's whole `selfCheck` (`:2699–2765`) with its own
tolerances: mass sum, per-row `share`/`cum`, the boundary index being the FIRST row at or past
80%, per-capability pareto↔scatter agreement, the recomputed legibility share, and
`quadCounts().total === scatter.length`. Each was negative-tested by injecting the violation.
Deriving a number is only an improvement if the derivation is verified.

**Deliberate deviations, each for a stated reason:**

- **The Pareto plots `share`, not `mass`.** The source is a dual-axis chart (mass left,
  cumulative % right); the top-level plan forbids that and audit check 24 enforces it. `share` is
  the same quantity as a percentage, which puts both series on one 0–100 axis. Worth knowing the
  plan's word "exactly" is loose: each `share` is rounded to one decimal, so they sum to **100.3**,
  not 100 (within the source's own 0.12-point tolerance — see #167).
- **The cumulative line sits at the bar centre, not its right edge** (`:3618`). Recharts aligns a
  line to the category band centre; forcing right-edge alignment needs a numeric axis with
  hand-computed pixel bar widths. All three exact statements are kept instead: the 80% rule, a
  vertical rule on the boundary bar, and the label naming the gap number.
- **The scatter is square.** Both axes carry the same 0–4 scale, so equal pixels per unit makes
  each quadrant a true quarter of the space. The source's 0.74 ratio squashes the vertical axis.
- **The two binding axes are two lightness steps, not two hues** — the neutral preset has no
  second hue. Measured: all five chart tokens are one greyscale ramp, identical in both modes, so
  legibility swaps `--chart-5`↔`--chart-1` (prominent in either mode) and capability holds a
  non-swapping mid-grey `--chart-2`. A first attempt at `--chart-4`/`--chart-2` left only ΔL 21
  and the two series were not tellable apart on screen.
- **The scatter's four leader-line labels become plain right-positioned labels.** The source has a
  collision-avoiding placement routine for exactly four named points; the labels and its two
  shortenings are ported, the leader lines are not.
