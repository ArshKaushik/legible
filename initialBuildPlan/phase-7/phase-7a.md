# Phase 7a — The virtualiser

**Depends on:** 3c · **Unlocks:** 7b
**Estimate:** 25–45K tokens · 15–25 min
**Run with:** `/model sonnet` · `/effort high`

## Build

```ts
const virtualizer = useVirtualizer({
  count: rows.length,
  getScrollElement: () => scrollRef.current,
  estimateSize: () => (narrow ? 132 : 34),
  overscan: 10,
  getItemKey: i => rows[i].id,      // stable → scroll survives a status change
})
```

`getItemKey` returning the stable row id (not the index) is what keeps scroll position when a
status changes in phase 9.

> The `narrow ? 132 : 34` branch above was never built as written — there was no narrow card
> layout yet to size for (bug-report #76), and as of the 2026-09-16 desktop-only decision, there
> never will be (11b is cut). The actual implementation is `estimateSize: () => 34`, unconditionally.

## Costs to accept, stated

- **`<table>` auto-layout is gone.** Requires `table-layout: fixed` with explicit column sizes —
  which is an improvement anyway, since widths currently jitter as you filter.
- **Ctrl/Cmd-F no longer finds off-screen rows.** Mitigated by the search box being the primary
  affordance — and today it only searches 400 rows anyway.
- **Own scroll container** rather than window scroll. This is also what makes `position: sticky` on
  `<thead>` trivial instead of fragile.

## Do not use `ScrollArea`

It wraps content in a Radix/Base UI viewport with its own scroll mechanics, and
`useVirtualizer`'s `getScrollElement` needs a plain overflow container it can measure. Using both
is a known source of broken scroll maths.

## Done means

Scrolling through all 860 is smooth; DOM node count stays roughly constant while scrolling
(check in devtools, not by feel).

## Verify

```bash
# with the table open, in the console:
document.querySelectorAll('tbody tr').length   # should be ~40, not 860
```
