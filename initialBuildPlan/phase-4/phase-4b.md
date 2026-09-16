# Phase 4b — Sort bar and the test matrix

**Depends on:** 4a · **Unlocks:** —
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

**`src/components/jobs/sort-bar.tsx`**

```
Sorted by  [1 Posted newest first ×] [2 P 1 first ×]  [+ then by… ▾]  [reset sort]
```

- one chip per level, ordinal shown only when `SORT.length > 1`
- clicking a chip's **label** flips just that level; `×` removes just that level
- **`+ then by…`** is a `Select` listing every column not already in the sort — this is the
  discoverable path, not shift-click
- `reset sort` renders only when the sort is not the soft default

Add `user-select: none` to `thead th`. Shift-click on a table is the browser's *extend text
selection* gesture, which is why the modifier felt broken in the prototype.

## The test matrix — all eleven

1. plain click `pri` from soft default → adopts, stays asc
2. plain click `fit` → goes **desc** first
3. plain click `co` → goes **asc** (proves the `sortDescFirst` trap is handled)
4. shift-click appends a level
5. shift-click an existing level flips it
6. third shift-click removes it
7. removing the last level snaps back to soft `pri` asc
8. `+ then by…` builds Posted → Priority entirely through the dropdown
9. chip label click flips only its own level
10. `×` removes only its own level
11. `reset sort` appears only when `!isSoftDefault`

Plus the regression: **sorting by Status reorders rows.**

## Done means

All eleven pass, and a screenshot shows the sort bar with two levels stacked.

## Verify

```bash
pnpm exec vitest run src/components/jobs/sort-bar.test.tsx
```
