# Phase 4a — Sort state and the adapter

**Depends on:** 3c · **Unlocks:** 4b
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model opus` · `/effort high`

## Build

**`src/lib/sort.ts`**

```ts
export const DEFAULT_SORTING: SortingState = [{ id: "pri", desc: false }]
export const DESC_FIRST = new Set(["fit", "comp"])
export const sortParser = createParser<SortingState>({ … })   // ?sort=pri.asc,fit.desc
```

Serialise compactly as `pri.asc,fit.desc`, not JSON.

**The adapter** in `jobs-view.tsx` — three lines, handling the two places TanStack differs:

```ts
const onSortingChange: OnChangeFn<SortingState> = updater => {
  const next = typeof updater === "function" ? updater(sorting) : updater
  if (next.length === 0) { setSorting(DEFAULT_SORTING); setSoft(true); return }  // never empty
  if (soft) setSoft(false)                                                        // first click adopts
  setSorting(next)
}
```

The `soft` flag stays a **sibling boolean** — `SortingState` must remain a valid `{id,desc}[]` for
TanStack, so it cannot carry an extra field.

## Two traps

1. **`sortDescFirst` is auto-inferred for number columns.** Four of your columns produce numbers;
   only `fit` and `comp` should default desc-first. Set `sortDescFirst: false` at table level.
2. **Removal is coupled.** `enableSortingRemoval` governs plain-click removal and
   `enableSortingRemoval && enableMultiRemove` governs shift-click. You cannot get "no removal on
   plain click, removal on shift-click" from flags — keep both `true` and catch
   `next.length === 0` in the adapter.

Also set `maxMultiSortColCount: 4`. Twelve stacked levels is not a sort, it is a hash.

## Done means

`tsc` clean; sorting by `fit` puts 98 first; sorting by `status` actually reorders (the bug fix).

## Verify

```bash
pnpm exec vitest run src/lib/sort.test.ts
```
