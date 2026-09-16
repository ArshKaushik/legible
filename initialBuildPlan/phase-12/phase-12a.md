# Phase 12a — The histogram

**Depends on:** 5 · **Unlocks:** 12b
**Estimate:** 15–30K tokens · 10–20 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

**`src/components/jobs/fit-histogram.tsx`** — `BarChart` bucketed by fit in steps of 5, over the
**currently filtered** set so it responds to the other filters.

Two series treatments in one chart: bars **above** the current `fit` threshold in `--chart-1`,
bars **below** it in `--chart-4` (muted). That is the "what you are cutting" signal, and it uses
lightness rather than hue — which is all the neutral palette offers, and is correct here since
the two groups are ordered, not categorical.

`ChartContainer` + `ChartTooltipContent`. Wrap in `Figure` with a claim line stating how many
rows the current threshold excludes.

## Done means

- renders inside `Figure`, matching the other charts
- with defaults, the visual split at 60 accounts for the 240 excluded rows
- no dual-axis (`grep -c yAxisId` → 0)

## Verify

```bash
# screenshot and look at it — a chart that renders nothing still returns 200
```

---

## Built — annotations against the spec

**Done.** `src/components/jobs/fit-histogram.tsx` renders inside `Figure` beside `FilterBar`; the
bucketing itself is pure and lives in `src/lib/fit-buckets.ts` so it is testable without a chart.
Gates: `typecheck 0 · lint 0 (4 known incompatible-library warnings) · test 560/560 stable ×3 ·
verify 0 · audit 30/30 · build 0`.

### "Currently filtered" means every filter but the one this chart is about

Read literally, the spec's "over the currently filtered set" would bucket the SAME rows `data`
already shows — which have already had `fit < filters.fit` removed by `rowPasses`, so every
"below threshold" bar would read zero and the chart could never show what a lower cut would bring
back. `JobsView` computes a second, separate array with `{ ...filters, fit: 0 }` — every other
active filter still applies, only the fit cut itself is lifted — which is what makes the excluded
bars visible at all. This is the one place the spec's own wording, taken at face value, would have
shipped a chart that can never show its own reason for existing.

### The colour assignment inverts in dark mode — bug #126

The spec's literal instruction ("above in `--chart-1`, below in `--chart-4`, muted") is wrong for
half the app's supported modes. `--chart-1` (lightness 0.87) and `--chart-4` (0.371) are declared
IDENTICALLY in `:root` and `.dark` — verified with `getComputedStyle` on a real rendered bar, not
assumed from the hex values. On white, `--chart-4` is the bold, high-contrast one; on near-black,
`--chart-1` is. A flat assignment following the spec would make "at or above threshold" — the
survivors, the thing worth emphasising — the FAINTEST bars on the page in dark mode, while
"below" (excluded) becomes the brightest. Fixed with `ChartConfig`'s `theme` field, which swaps
which literal token backs each semantic role per mode, so the two ACTUAL colours never change and
which one means "prominent" always does. This is the identical failure mode 13b's own dark-mode
pass already found once in the priority ramp — an ordered pair of absolute lightness steps does
not stay correctly ordered against a background that itself inverts — surfacing here because this
is the first OTHER place in the codebase that reaches for two chart lightness steps to express an
ordered (not categorical) relationship.

### The spec's own numbers were stale, and the tooltip needed one extra step

"240 excluded" was measured against an 860-row harvest; the current 841-row one excludes **225**
at the default threshold (825 live rows, 600 clear fit ≥ 60) — the `Figure` claim computes and
states this at render time rather than repeating a number that drifts on every re-harvest, the
same fix bug #122 made for `/import`'s stale "44 groups." Separately, `ChartTooltipContent`'s own
`labelFormatter` resolves its `value` argument through a config-key lookup keyed by the `Bar`'s
`dataKey` ("count"), which never matches this chart's config keys ("above"/"below") — a naive
formatter reading that argument gets `undefined`. The fix reads the bucket straight off
`payload[0].payload.bucket`, the original datum, bypassing the broken lookup entirely (bug #128).

### Verify

```
claim: "The fit ≥ 60 cut excludes 225 of 825 roles that match every other filter."
light mode bar fills: [chart-1 (faint), chart-4 (bold)]   — above=bold, below=faint ✓
dark mode bar fills:  [chart-4 (faint), chart-1 (bold)]   — above=bold, below=faint ✓
tooltip: "fit 75–80 / count 80"
grep -c yAxisId src/ → 0
console errors: none
```

Screenshots at 1440px, both modes, looked at directly — not just measured — confirming the visual
split at the default threshold reads the same way (kept bars bold, excluded bars muted) in both.

