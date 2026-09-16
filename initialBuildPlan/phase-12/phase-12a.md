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
