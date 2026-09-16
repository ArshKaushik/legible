# Phase 3c — Table shell

**Depends on:** 3b · **Unlocks:** 4
**Estimate:** 25–45K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort medium`

## Goal

`/jobs` replaced: all 841 rows (860 at the time this spec was written; the harvest has since
been refreshed) rendered in a real table. Still no filters, no sorting, no
virtualiser.

## Build

**`src/app/jobs/page.tsx`** (RSC) — `getJobs()` + `getFacets()` → `<JobsView>`. Delete the
`ComingSoon` placeholder.

**`src/components/jobs/jobs-view.tsx`** (`"use client"`) — the orchestrator. For now it just holds
`useReactTable` with `getCoreRowModel` and renders. Filter state, sort state and the virtualiser
land in later phases; this is the shell they attach to.

**`src/components/jobs/jobs-table.tsx`** — stock `Table` primitives, `table-layout: fixed`,
explicit widths from `COLUMNS`.

```ts
const table = useReactTable({
  data, columns: COLUMNS,
  getRowId: row => row.id,          // stable identity across data recreation
  getCoreRowModel: getCoreRowModel(),
})
```

**Do not install shadcn's "data-table".** It is not a registry component, it is a docs recipe that
wires `getPaginationRowModel` — which is the strategy the plan rejects on product grounds.

## Expect it to feel slow

841 rows × ~18 elements (11 columns, not 12 — see the correction below) is ~15,000 DOM
nodes and it will be sluggish. **That is correct at this
stage.** Phase 7 fixes it. Do not reach for pagination to make this sub-phase feel better.

## Done means

- `/jobs` returns 200 and renders **841** rows (the current harvest count)
- column widths do not shift between renders
- `tsc` + `eslint` clean
- **a screenshot at 1440px, looked at** — phase 0 proved structural asserts pass while something
  renders nothing. Done here by the user, since the browser extension could not connect this
  session; the look caught a real issue (see the correction below), which is exactly this
  requirement doing its job.
  renders nothing

## Verify

```bash
curl -s localhost:3000/jobs | grep -c '<tr'      # ~861 incl. header
pnpm exec tsc --noEmit && pnpm exec eslint src
```


---

### Correction, applied during this sub-phase

**Deadline was merged into Posted, dropping the table to 11 columns.** See the correction note on
`phase-3a.md` for the full reasoning — this is the sub-phase where it was actually caught, via the
user looking at the rendered table per this spec's own "screenshot, looked at" requirement.
