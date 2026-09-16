# Phase 11b — Responsive cards (DESCOPED, not building this)

**Depends on:** 11a · **Unlocks:** —
**Estimate:** ~~30–55K tokens · 20–30 min~~

> **Cut on 2026-09-16, by direct product decision.** Legible is a desktop tool; "decent
> responsiveness on different desktop sizes is okay, but we don't need to go below tablet or
> mobile." This entire sub-phase existed only to replace the table's below-`sm` column-hiding
> (`meta.hideSm`, phase 3a) with a promoted-fields card view for phone widths — a real narrow-
> viewport UI, not a desktop one. With mobile out of scope, there is nothing left for it to do.
>
> **Nothing downstream breaks.** The existing `hidden sm:table-cell` treatment on Seniority,
> Location and Posted (3a/3c) already degrades acceptably on a narrow desktop window — it just
> hides three columns rather than promoting them, which is now the intended permanent behaviour,
> not a stopgap. `jobs-table.tsx`'s own `estimateSize` comment and `columns.ts`'s `hideSm` doc
> comment were both updated to stop pointing at this file as pending work.
>
> Kept below, unedited, as a record of what was scoped and why it looked worth doing at the time —
> not because any of it should still be built.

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
