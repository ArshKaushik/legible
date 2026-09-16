# Phase 12b — Brushable

**Depends on:** 12a · **Unlocks:** —
**Estimate:** 15–30K tokens · 10–20 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

Clicking or dragging a bucket sets `fit` through the same nuqs parser the slider uses — **one
source of state, two controls.** The slider stays (it is precise and keyboard-accessible); the
histogram becomes the visual way to reach the same value.

Throttle the URL write at 200ms, exactly as the slider does. Reads stay synchronous so the
interaction does not lag.

## Done means

- dragging across buckets updates `fit`, the URL, the row count and the slider together
- the slider and the histogram never disagree
- keyboard users can still reach every value via the slider

## Verify

```bash
pnpm exec vitest run src/components/jobs/fit-histogram.test.tsx
```
