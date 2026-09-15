# Phase 4 — Sorting

**Estimate:** 60–100K tokens · 30–50 min · two sub-phases
**Depends on:** 3 · **Unlocks:** nothing blocking, but 5 assumes it

## Goal

Multi-level sort that behaves the way a header click behaves everywhere else, plus a visible
control so the multi-column feature is not hidden behind a modifier key.

## Why TanStack's built-in, not custom state

`SortingState` is already `{id, desc}[]` — the exact model `jobs.html` hand-rolled at
`1116-1162`. Plain click replaces, shift-click appends, shift again flips, third removes,
`getSortIndex()` gives the chip ordinal. Custom state would mean reimplementing
`getSortedRowModel` to gain nothing.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [4a](phase-4a.md) | `sort.ts` + the `onSortingChange` adapter | 30–50K | 3c |
| [4b](phase-4b.md) | `SortBar` + the 11-case test matrix | 30–50K | 4a |

## The history worth knowing

This interaction was changed **three times** in the prototype. First every click appended a
tiebreaker, so clicking Priority appeared to do nothing. Then it was moved to shift-click only —
which felt broken because `thead th` had no `user-select: none`, so shift-click drag-selected the
table instead of registering. The resolution was a **visible `+ then by…` dropdown**, with
shift-click kept as a shortcut. Do not re-litigate it.
