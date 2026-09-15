# Phase 5 — Filters and URL state

**Estimate:** 80–130K tokens · 45–75 min · three sub-phases
**Depends on:** 3 · **Unlocks:** 6 (search composes into the same predicate)

## Goal

Fifteen filters, all in the URL, with defaults that exist in exactly one place.

## Why nuqs

`useQueryState` returns the new value **synchronously** and only throttles the
`history.replaceState`. Hand-rolling `useSearchParams` + `router.replace` gives a value one render
behind — a visibly laggy search box and a stuttering slider. That single property is the reason.

It also kills a real bug: today `reset filters` rebuilds the filter object with `fit: 0` while
init uses `fit: 60`, because the defaults are written twice, 265 lines apart. With nuqs the
defaults exist **once** in the parser map and reset is `setFilters(null)`.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [5a](phase-5a.md) | `filters.ts` — parsers + `rowPasses` predicate | 30–50K | 3c |
| [5b](phase-5b.md) | `FilterBar` — the 15 controls | 30–50K | 5a |
| [5c](phase-5c.md) | Reset, count label, empty state | 20–35K | 5b |

## Two filters that do not exist today

- **`arch`** is evaluated in `pass()` but has no control, so it can never be set.
- **`wp` (workplace)** has no filter at all, though it is a top-three job-search axis and
  `import_harvest.py` already normalised 12 spellings into 4 clean values.
