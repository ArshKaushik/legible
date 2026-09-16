# Phase 5a — Parsers and the predicate

**Depends on:** 3c · **Unlocks:** 5b
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort high`

## Build

**`src/lib/filters.ts`** — one parser map, which is the single source of defaults:

```ts
export const filterParsers = {
  q:        parseAsString.withDefault(""),
  fam:      parseAsStringLiteral(FACETS.fam).withDefault(""),
  arch:     parseAsStringLiteral(FACETS.arch).withDefault(""),
  sen:      …, plat: …, fric: …, kind: …, spons: …, ai: …,
  wp:       parseAsStringLiteral(["remote","hybrid","onsite"]).withDefault(""),
  live:     parseAsStringLiteral(FACETS.live).withDefault("live"),   // ← non-empty default
  fit:      parseAsInteger.withDefault(60),                          // ← non-empty default
  fresh:    parseAsInteger.withDefault(0),
  comp:     parseAsInteger.withDefault(0),
  hideDone: parseAsBoolean.withDefault(false),
}
```

`parseAsStringLiteral` over the real facet arrays means a stale or hand-edited URL degrades to the
default rather than silently filtering to zero rows.

**`rowPasses(row, filters, bits)`** — one conjunctive predicate, **not 14 `columnFilters`**. The
filters are a single AND-chain over scalar fields; one function is faster, reads directly against
the original `pass()`, and stays unit-testable in isolation. `data` becomes
`useMemo(() => rows.filter(r => rowPasses(r, f, bits)), [rows, f, bits])` and TanStack only sorts.

Leave `getFilteredRowModel` registered but idle, so column filters stay available later without
restructuring.

## Done means

With defaults applied, **620 of 860 rows pass.** That number is the regression test — it is also
why the prototype's `slice(0,400)` cap bites on first paint today.

**Correction, found while building: the harvest has since moved to 841 rows** (a `pnpm refresh`
during this build closed 19 roles), so the real regression number is **600 of 841**, computed
directly against `database/harvest/jobs.json` rather than trusted from this spec. Asserting the
stale 620 would either fail immediately against current data or invite weakening the test to
match a number that no longer describes anything real.

## Verify

```bash
pnpm exec vitest run src/lib/filters.test.ts   # asserts 620
```
