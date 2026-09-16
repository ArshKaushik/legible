# Phase 9a — Action and provider

**Depends on:** 1e · **Unlocks:** 9b
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model opus` · `/effort high`

## Build

**`src/lib/use-status-store.`~~`ts`~~`tsx`** — `StatusProvider` + `useStatus()` / `useSetStatus()`
(plus `useStatusMap()`, which is the slice `JobsView` actually merges into rows).

> `.tsx`, not `.ts` — the module exports a provider, so it contains JSX (bug-report #103).

Seeded from the **layout** (an RSC) reading `readState()` once. The layout does not re-render on
navigation, so this is a one-time seed shared by `/jobs` and `/pipeline`. It is a few KB — tens of
entries realistically, not 860.

Mutations call `applyStatePatches` from phase 1e and merge the returned state.

**Optimistic updates via the shared pure reducer:**

```ts
import { applyPatch } from "@/lib/db";          // the SAME function the server runs
const [optimistic, addOptimistic] = useOptimistic(state, (s, p: Patch) => applyPatch(s, p, ctx).next)
```

This is why `patch.ts` was built pure in 1b — client and server run identical logic, so optimistic
UI cannot drift from what actually lands.

**Cross-browser sync** — the whole point of the rebuild, so close it properly:
- same browser, multiple tabs → `BroadcastChannel('legible.state')`, post `{seq, state}` after a
  successful action, adopt if `seq > local.seq`
- different browsers → `GET /api/state/seq` returns `{seq}` (~20 bytes), polled every 4s, paused
  on `document.hidden`. On change, fetch the few-KB state.

> **"Fetch the few-KB state" needed an endpoint the spec never named** — added `GET /api/state`
> (bug-report #104). GET-only on purpose: every write stays on the one server action that takes
> the lock.
>
> **Also closed here: bug-report #29** (all routes prerendering as static). The Open table
> deferred it to this phase assuming "status mutations make these routes dynamic anyway" — not
> true in Next 16, where reading a file in an RSC doesn't opt out of prerendering. Fixed with
> `export const dynamic = "force-dynamic"` in the root layout.
>
> **Measured, both sync paths, with real browsers rather than reasoning:** two storage-isolated
> Playwright contexts (the Chrome-vs-Safari case) adopted each other's writes in ~3.2–3.5s via
> the poll, in both directions, with no reload; two tabs in one context adopted in **8ms** via
> `BroadcastChannel`. The replay invariant then held against those clicks — `pnpm run verify`
> reported "5 record(s) rebuild the snapshot exactly" on writes that came from a browser, not a
> fixture.

## Done means

Calling the action from a test component writes `state.json`, appends to `changes.jsonl`, and the
provider reflects it without a page reload.

## Verify

```bash
cat database/state.json | jq '.seq, .jobs'
tail -2 database/changes.jsonl | jq '{seq,kind,ref,from,to}'
```
