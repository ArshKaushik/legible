# Phase 12 — The fit histogram

**Estimate:** 30–60K tokens · 20–35 min · two sub-phases
**Depends on:** 5, 6 · **Unlocks:** —

## Goal

The one genuinely new chart, and the obvious missing one on a board whose entire premise is a fit
score. It replaces the bare slider with something that shows you **what you are cutting**.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [12a](phase-12a.md) | The histogram | 15–30K | 5 |
| [12b](phase-12b.md) | Wire it as the brushable filter | 15–30K | 12a |

## Rules inherited from phase 0

- `isAnimationActive={false}` on every mark — non-negotiable, and now verified rather than
  theoretical
- colours from `--chart-*` only, never a raw `var()` into a fill
- single series → no legend; the caption names it
- wrap in the shared `Figure` frame so it reads as part of the same system
