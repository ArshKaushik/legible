# Phase 6a — Server haystack and the bitset route

**Depends on:** nothing · **Unlocks:** 6b
**Estimate:** 25–45K tokens · 15–25 min
**Run with:** `/model sonnet` · `/effort high`

## Build

**`src/server/search-index.ts`** — a `globalThis`-pinned singleton (same reasoning as the db lock:
`next dev` gives you more than one module instance).

```ts
function haystack() {            // built once, ~9ms
  HAY ??= jobs.map(j => `${j.co} ${j.t} ${j.loc ?? ""} ${desc[j.id] ?? ""}`.toLowerCase())
  return HAY
}
export function searchBits(q: string): string {   // ~1ms, LRU-cached at 200 entries
  const bits = new Uint8Array((n + 7) >> 3)
  for (let i = 0; i < hay.length; i++) if (hay[i].includes(q)) bits[i >> 3] |= 1 << (i & 7)
  return Buffer.from(bits).toString("base64")
}
```

Row order matters: `import_harvest.py` assigns `i` **after** the fit sort, so the bitset index and
the client row order are the same. Do not re-sort on either side.

**`src/app/api/search/route.ts`** — a **Route Handler, not a Server Action**, deliberately:
Server Actions are POST-only and Next serialises them per client, so a response for `"des"` can
land after `"design"` and clobber it, with no built-in cancellation. `GET` is cancellable with an
`AbortController` and cacheable.

## Done means

```bash
curl -s 'localhost:3000/api/search?q=design+system' | jq '.n'   # 860
```
and the popcount of the returned bitset is **377**. Commit that number as a test — it is the
regression check that the haystack is built over the right rows in the right order.

**Correction, found while building: the harvest has since moved to 841 rows** (the same
`pnpm refresh` that changed every other regression number in this plan), so the real numbers are
`n: 841` and popcount **367**, both recomputed directly against `database/harvest/` and confirmed
again live against the running server.

## Verify

```bash
pnpm exec vitest run src/server/search-index.test.ts
```
