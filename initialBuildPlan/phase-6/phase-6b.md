# Phase 6b — Client wiring

**Depends on:** 6a, 5a · **Unlocks:** —
**Estimate:** 25–45K tokens · 15–25 min
**Run with:** `/model sonnet` · `/effort high`

## Build

**`src/lib/use-search-bits.ts`** — 150ms debounce, one `AbortController` cancelled on every new
keystroke, a `Map` cache keyed by query.

**`src/lib/bitset.ts`** — `decodeBits()`, `hasBit(bits, i)` as O(1) bit math:
`(bits[i >> 3] >> (i & 7)) & 1`. No `Set` allocation.

Compose it as **one more predicate** inside `rowPasses`, alongside the other thirteen:

```ts
if (bits && !hasBit(bits, r.i)) return false
```

In `JobsView`:

```ts
const [q] = useQueryState("q", parseAsString.withDefault(""))
const deferredQ = useDeferredValue(q)      // React yields the input first
const bits = useSearchBits(deferredQ)
```

**While a request is in flight the previous bitset stays applied**, so the table never flashes
empty.

## Done means

- typing `figma` filters the table, and the row count drops
- typing fast drops no characters and the caret never jumps
- a substring that only appears in a **description** still matches — this is the whole point, and
  it is what a client-side index would have broken
- no request for an empty query

## Verify

```bash
pnpm exec vitest run src/lib/use-search-bits.test.ts
# then type into the real box and watch the network tab: one request per pause, not per keystroke
```
