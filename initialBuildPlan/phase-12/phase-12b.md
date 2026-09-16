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

---

## Built — annotations against the spec

**Done.** Click or drag on `FitHistogram`'s bars sets `fit` through the exact same nuqs key and
parser the slider uses. Gates: `typecheck 0 · lint 0 (4 known incompatible-library warnings) ·
test 569/569 stable ×3 · verify 0 · audit 30/30 · build 0`.

### "One source of state, two controls" needed no new throttle

The spec asks to "throttle the URL write at 200ms, exactly as the slider does." Reading
`use-job-filters.ts` first: `fit` already carries `throttle(200)` on its PARSER
(`base.fit.withOptions({ limitUrlUpdates: throttle(200) })`), which every subscriber to that key
inherits automatically — including `FitHistogram`'s own independent `useJobFilters(facets)` call,
the same "call it twice" pattern `FilterBar` and `JobsView` already use. There was nothing left
for this file to throttle itself; doing so would have meant two independent throttles racing.

### Recharts silently drops zero-value bars — bug #129

Wiring `onMouseDown`/`onMouseMove` onto `<Bar>` and then counting the actual rendered DOM elements
in a real browser (not assumed from the data array) found 15 `.recharts-bar-rectangle` elements
where 20 were expected. The real harvest's minimum fit is 25, so buckets 0/5/10/15/20 are always
empty, and Recharts renders NO shape at all for a `count: 0` entry — not a zero-height one, an
absent one — leaving five slots with nothing to receive a click. Fixed with `minPointSize={2}`,
which floors every bar's rendered height regardless of its value.

### The DOM's own event batching, not just nuqs's throttle, needed a real test

A first draft of the drag test fired three `fireEvent`s (`mousedown`, two `mousemove`s) inside one
`act()` block and got back only the FIRST value — `dragging`'s `setState` from the mousedown had
not committed by the time the next `fireEvent` fired within the same synchronous block. Splitting
each step into its own `act()` call fixed it; logged as bug #130 because a version of this test
that only asserted "an update happened" would have passed while proving nothing about the actual
multi-step drag.

### Verify — live, in a real browser

```
bar count: 20 (was 15 before minPointSize)
click bucket 15 -> url ?fit=75, slider "fit ≥ 75"    — agree
drag bucket 3 -> bucket 17 -> url ?fit=85, slider "fit ≥ 85"  — agree
result count updates live: 174 of 841 roles at fit ≥ 85
console errors: none
```

Screenshot after the drag shows the bold/muted split correctly following the new threshold, the
empty low-end buckets rendered as thin slivers rather than gaps, and the tooltip still reachable
mid-interaction.
