# Phase 11b — Responsive cards

**Depends on:** 11a · **Unlocks:** —
**Estimate:** 30–55K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

**`src/lib/use-is-narrow.ts`** — `useSyncExternalStore` over `matchMedia("(max-width: 40rem)")`,
server snapshot `false` (desktop-first, so SSR emits the table).

**`src/components/jobs/role-card-list.tsx`** — `<ul role="list">` of `<li><article>`.

One row model, two renderers, switched in JS:

```tsx
{narrow ? <RoleCardList rows={rows} … /> : <RoleTable table={table} … />}
```

Both consume the same `table.getRowModel().rows`, so sort and filter are identical and only
`estimateSize` differs (132 vs 34). **One tree — not a doubled DOM behind `hidden sm:block`,
which would make the virtualiser's size estimate wrong for whichever branch is hidden.**

## Why not the `data-k` CSS trick

The prototype used `td[data-k]:before { content: attr(data-k) }`. It has one virtue — a single
source for the label — and four problems: generated content is not selectable or copyable;
`display:block` on table elements strips the implicit ARIA roles so a card list narrates as a
broken table; `<table>` fights `table-layout: fixed`; and `.hide-sm` **deletes** four columns.

The replacement keeps the single source — the label is read from
`column.columnDef.header` — but lands as a real `<dt>`.

## The inversion

`meta.hideSm` changes meaning: on desktop it means *hide when narrow*; on cards it means
**promote into the detail list**. So **the card shows more than the desktop row, not less.**

## Done means

At 375px: Seniority, Location, Posted and Deadline are all **present** — none of which appear on
mobile today. Labels are selectable. Tap targets ≥ 44px.

## Verify

```bash
# screenshot at 390px and look at it
```
