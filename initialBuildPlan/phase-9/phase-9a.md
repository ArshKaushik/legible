# Phase 9a — Action and provider

**Depends on:** 1e · **Unlocks:** 9b
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model opus` · `/effort high`

## Build

**`src/lib/use-status-store.ts`** — `StatusProvider` + `useStatus()` / `useSetStatus()`.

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

## Done means

Calling the action from a test component writes `state.json`, appends to `changes.jsonl`, and the
provider reflects it without a page reload.

## Verify

```bash
cat database/state.json | jq '.seq, .jobs'
tail -2 database/changes.jsonl | jq '{seq,kind,ref,from,to}'
```
