"use client";

import { useEffect, useRef } from "react";
import { useVirtualizer, type Virtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { flexRender, type Table as ReactTable } from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { useRowKeyboardNav } from "@/lib/use-row-keyboard-nav";
import type { JobWithStatus } from "@/lib/columns";

/**
 * Virtualised, so 841 rows costs O(viewport) DOM nodes, not O(841). This is
 * what deletes the prototype's row cap by construction — there is
 * nothing left to slice, rather than a higher number to slice at.
 *
 * A NATIVE `<table>` cannot have individually `position: absolute` rows —
 * table layout does not support it, and a `<tr>` given `position: absolute`
 * computes its own width independent of the table's column algorithm,
 * breaking alignment with the header. The standard fix (TanStack's own
 * virtualised-table recipe) keeps the semantic `<table>`/`<thead>`/`<tbody>`/
 * `<tr>`/`<td>` tags — for accessibility and for `flexRender` to keep
 * working unchanged — but overrides their CSS `display` to `grid`/`flex` so
 * each row can be absolutely positioned within a `tbody` whose height is set
 * to the virtualizer's own total size. Every cell's width is then set
 * explicitly from `column.getSize()`, on both the header AND the body cells
 * — under `display: grid`/`flex` there is no native table layout left to
 * infer a body cell's width from its header.
 *
 * "`<table>` auto-layout is gone. Requires ... explicit column sizes" in the
 * phase-7a spec's own "costs to accept" section is this exact tradeoff.
 *
 * One more cost that tradeoff quietly bought: `TableHead`/`TableCell`'s own
 * `align-middle` class (`vertical-align: middle`) only does anything on a
 * real `display: table-cell` box. Once a row is `display: flex`, the browser
 * treats a `table-cell` child as `block` instead, `vertical-align` becomes a
 * no-op, and flex's own default (`align-items: stretch`) doesn't recenter
 * the content — it just stretches the box, leaving content flush to the
 * top. `alignItems: "center"` on both row styles below is what actually
 * restores centering; the stock class was never doing it here.
 */
/**
 * The three pinned columns (P, Company, Role) stick to the left edge when
 * the table scrolls sideways, so every row stays identifiable (2026-11-26).
 * Each needs an opaque background, or the scrolled columns show through;
 * on hover, and while its status menu is open, that background matches the
 * row's own translucent tint mixed over the page. Role, the last pinned
 * column, gets a hairline once the table is actually scrolled.
 */
// Written out in full: Tailwind only generates classes it finds whole in
// the source, so these cannot be assembled from a shared string.
const PINNED_CELL = [
  "sticky z-10 bg-background",
  "group-hover/row:bg-[color-mix(in_oklch,var(--muted)_50%,var(--background))]",
  "group-has-aria-expanded/row:bg-[color-mix(in_oklch,var(--muted)_50%,var(--background))]",
];
const PIN_EDGE = "border-r border-transparent in-data-[scrolled-x=true]:border-border";

type PinnableColumn = { id: string; getStart: () => number; columnDef: { meta?: { pin?: boolean } } };
function pinStyle(column: PinnableColumn) {
  return column.columnDef.meta?.pin ? { left: `${column.getStart() / 16}rem` } : {};
}
function pinClass(column: PinnableColumn, base: string | string[]) {
  if (!column.columnDef.meta?.pin) return null;
  return cn(base, column.id === "t" && PIN_EDGE);
}

/**
 * Scroll to top on a NEW filtered set, never on a re-sort of the same one.
 * `dep` is `JobsTable`'s `resetScrollOn` prop — see its doc comment for why
 * that is now an explicit filter/search signal rather than the filtered
 * array's identity, which phase 9 turned into a false positive.
 *
 * Extracted from the component and exported specifically so it is testable
 * against a mock `{ scrollToOffset }` object — jsdom has no real layout
 * engine, and a probe confirmed `virtualizer.scrollToOffset(0)` does not
 * actually move a real `scrollTop` there (it left a manually-set 500
 * untouched), so asserting on jsdom's `scrollTop` would test jsdom's scroll
 * physics, not this decision logic.
 */
export function useScrollToTopOnChange(
  virtualizer: Pick<Virtualizer<HTMLDivElement, Element>, "scrollToOffset">,
  dep: unknown
): void {
  // A fresh page load has nothing to reset FROM, and calling scrollToOffset
  // before the container has a measured height is a no-op at best — so the
  // very first render is skipped, not just the first CHANGE.
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    virtualizer.scrollToOffset(0);
    // `dep` identity is deliberately the ONLY dependency; `virtualizer` is
    // stable across renders of the same mount, and including it would not
    // change behaviour, only the lint rule's own literal-completeness check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dep]);
}

export function JobsTable({
  table,
  resetScrollOn,
  onRowClick,
  onEscape,
}: {
  table: ReactTable<JobWithStatus>;
  /** Fires with the row's id — skipped when the click lands on an
   *  interactive descendant (the Company cell's link), so opening the
   *  detail panel does not also trigger alongside a link navigation. */
  /** `via` says how the row was opened: the detail panel skips its
   *  animation for keyboard opens (keyboard actions never animate). */
  onRowClick?: (id: string, via: "pointer" | "keyboard") => void;
  /**
   * Escape, from anywhere in the grid. The prototype's own (and only)
   * keyboard binding was exactly this — `closePanel()` on Escape, globally
   * (`jobs.html:1758`) — so this mirrors it rather than inventing new
   * behaviour. In practice Base UI's `Sheet` already closes on Escape
   * itself once the panel has focus; this is the fallback for the moment
   * BEFORE the panel is opened, when focus is still on a row.
   */
  onEscape?: () => void;
  /**
   * The scroll-reset signal: a new reference means "a different QUESTION was
   * asked of the data", so jump back to the top.
   *
   * This used to be the filtered `data` array itself, on the reasoning that
   * its identity changed exactly when `filters` or `bits` changed. Phase 9
   * broke that assumption: merging status into rows also produces a new
   * array, so setting a status scrolled the board back to the top — and a
   * status change preserving scroll is phase 9's own acceptance test. The
   * live check caught it (`before=901 after=0`); no unit test could, because
   * jsdom has no scroll physics (see #81) and the hook itself was behaving
   * exactly as written.
   *
   * So the signal is now explicit rather than inferred from a coincidence of
   * array identity: `jobs-view.tsx` passes an object memoised on `filters`
   * and `bits` alone. A sort still preserves scroll (sorting happens
   * downstream in `getSortedRowModel`, and does not touch this), and so now
   * does a status change.
   */
  resetScrollOn: unknown;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const rows = table.getRowModel().rows;

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    // The dominant case is a single line per cell; Seniority (a years line,
    // when `yoe` is known) and Location (a workplace line, 372/841 rows) can
    // run to two. 34px is close for the common row and corrected for the
    // rest by `measureElement` below, which is the whole reason
    // `estimateSize` only needs to be close, not exact.
    //
    // The spec's snippet branches this on a `narrow` flag for a 132px card
    // row. That card layout was phase 11b's job; descoped per a 2026-09-16
    // product decision (desktop-only, no mobile card view), so this branch
    // will never be built — always 34, permanently, not a placeholder.
    estimateSize: () => 34,
    overscan: 10,
    // The row's stable id, not its index — an index would remap every row
    // on a re-sort, throwing away position and defeating the whole point of
    // this being keyed on identity: scroll surviving a status change
    // (phase 9), which is exactly what re-sorting on index would also break.
    getItemKey: (index) => rows[index]?.id ?? index,
  });

  const virtualRows = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();

  useScrollToTopOnChange(virtualizer, resetScrollOn);

  const { activeIndex, onKeyDown } = useRowKeyboardNav({
    rowCount: rows.length,
    // The visible range plus overscan — not exact, but a page jump landing
    // a little past one screenful is the right direction of error; landing
    // short of it is the one that would feel broken.
    pageSize: virtualRows.length,
    scrollToIndex: (index, opts) => virtualizer.scrollToIndex(index, opts),
    // Scoped to THIS container, not `document`: `data-index` also appears on
    // Base UI's slider thumb elsewhere on the page (bug #108), and a global
    // query would be one bad row-focus away from grabbing the wrong node.
    getRowElement: (index) =>
      scrollRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`) ?? null,
    onActivate: (index) => {
      const row = rows[index];
      if (row) onRowClick?.(row.original.id, "keyboard");
    },
    onEscape,
    // A DOM query rather than a ref threaded through `FilterBar`: the search
    // box is a sibling of this whole table in `JobsView`, not a descendant,
    // and its `id` is already unique and always mounted — see `filter-bar.tsx`.
    onFocusSearch: () => document.getElementById("job-search")?.focus(),
    resetOn: resetScrollOn,
  });

  return (
    <div
      ref={scrollRef}
      // `[&>[data-slot=table-container]]:overflow-visible` disarms the
      // stock `Table` component's own wrapper div, which unconditionally
      // renders `overflow-x-auto` (that div's classes aren't reachable
      // through `Table`'s props, and it's CLI-managed stock — not a file to
      // hand-edit). Left alone, that inner wrapper becomes a SECOND
      // horizontal scroll boundary nested inside this one, and because the
      // virtualized body is very tall, its scrollbar renders at the bottom
      // of that (mostly off-screen) box — nowhere near the visible
      // viewport. Making it `overflow-visible` lets the actual overflowing
      // content escape into THIS div, which is the one that should own
      // scrolling in both directions.
      className="min-h-0 flex-1 overflow-x-auto overflow-y-auto rounded-md border [&>[data-slot=table-container]]:overflow-visible"
      onKeyDown={onKeyDown}
      // A data attribute, not state: the hairline on the pinned edge only
      // needs CSS, and a re-render per scroll event would cost the
      // virtualised table for nothing.
      onScroll={(e) => {
        const el = e.currentTarget;
        const scrolled = String(el.scrollLeft > 0);
        if (el.dataset.scrolledX !== scrolled) el.dataset.scrolledX = scrolled;
      }}
    >
      {/*
        `role="grid"` down through `columnheader`/`row`/`gridcell` is
        EXPLICIT, not decorative: every row and cell here is `display: flex`
        or `display: grid` (the virtualisation trick above), and a browser
        drops a `<tr>`/`<td>`'s IMPLICIT table-part role the moment its CSS
        `display` stops being a table value. Without these, this entire
        board would read to a screen reader as an unstructured pile of divs.
      */}
      <Table
        role="grid"
        // minWidth: rows are `width: 100%` of this, so it must be at least
        // as wide as the columns, or the pinned cells (sticky within their
        // row) would run out of row to stick to when scrolled.
        style={{
          display: "grid",
          tableLayout: "fixed",
          width: "100%",
          minWidth: `${(table.getTotalSize() + 2) / 16}rem`,
        }}
      >
        <TableHeader
          role="rowgroup"
          style={{ display: "grid", position: "sticky", top: 0, zIndex: 1 }}
          className="bg-background"
        >
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow
              key={headerGroup.id}
              role="row"
              style={{ display: "flex", width: "100%", alignItems: "center" }}
            >
              {headerGroup.headers.map((header) => {
                const meta = header.column.columnDef.meta;
                const sorted = header.column.getIsSorted();
                const canSort = header.column.getCanSort();
                const level = header.column.getSortIndex();
                const stacked = table.getState().sorting.length > 1;

                return (
                  <TableHead
                    key={header.id}
                    role="columnheader"
                    // The row's `alignItems: "center"` (above) cannot reach
                    // this: stock `TableHead` carries an explicit `h-10`, so
                    // every header cell is ALREADY exactly the row's own
                    // height — there is no leftover space at the ROW level
                    // for centering to redistribute. The actual top-aligned
                    // content lives ONE LEVEL DEEPER, inside this now-40px
                    // block box, where the button/text sits in normal block
                    // flow (top-down) rather than centered. Measured, not
                    // guessed: a probe found the sort button flush to the
                    // cell's own top edge, unchanged by the row-level fix.
                    // Making the CELL ITSELF `flex`+`alignItems:"center"` is
                    // what actually centers its content; `justifyContent`
                    // replaces `text-right` for numeric columns, since a
                    // flex item's position comes from `justify-content`,
                    // not `text-align`, once the parent is `display: flex`.
                    style={{
                      // rem, not px: column sizes are written in px at the
                      // default 16px root, and scale with the reader's text
                      // size, so a larger font never truncates the headers
                      // (break-ui #11).
                      width: `${header.getSize() / 16}rem`,
                      flexShrink: 0,
                      flexGrow: meta?.grow ? 1 : 0,
                      ...pinStyle(header.column),
                      display: "flex",
                      alignItems: "center",
                      justifyContent: meta?.numeric ? "flex-end" : undefined,
                    }}
                    // aria-sort belongs on the cell, not the button: it
                    // describes the COLUMN's state to a screen reader
                    // walking the header row, which is how the sort is
                    // discoverable without seeing the arrow.
                    aria-sort={
                      sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : undefined
                    }
                    className={cn(
                      // select-none: shift-click on a table is the browser's
                      // extend-text-selection gesture. Without this, a
                      // shift-click to stack a sort level also highlights
                      // every header between the last click and this one —
                      // which is why the modifier felt broken in the
                      // prototype (jobs.html never set this).
                      "truncate select-none",
                      meta?.hideSm && "hidden sm:table-cell",
                      pinClass(header.column, "sticky z-20 bg-background")
                    )}
                  >
                    {header.isPlaceholder ? null : canSort ? (
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className={cn(
                          "-mx-1 inline-flex max-w-full items-center gap-1 rounded-sm px-1 py-0.5",
                          "hover:text-foreground focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
                          meta?.numeric && "flex-row-reverse"
                        )}
                        // Shift-click stacks a level; saying so beats
                        // expecting it to be discovered.
                        title={
                          sorted
                            ? "Click to change direction · shift-click to stack another column"
                            : "Click to sort · shift-click to add as a tiebreaker"
                        }
                      >
                        <span className="truncate">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                        </span>
                        {sorted === "asc" ? (
                          <ArrowUp className="size-3 shrink-0" aria-hidden />
                        ) : sorted === "desc" ? (
                          <ArrowDown className="size-3 shrink-0" aria-hidden />
                        ) : (
                          <ChevronsUpDown
                            className="text-muted-foreground/40 size-3 shrink-0"
                            aria-hidden
                          />
                        )}
                        {/* The ordinal only means something when more than
                            one level is active; drawing "1" on a single
                            sort is noise. */}
                        {sorted && stacked ? (
                          <span className="text-muted-foreground text-[0.625rem] tabular-nums">
                            {level + 1}
                          </span>
                        ) : null}
                      </button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody
          role="rowgroup"
          style={{ display: "grid", height: `${totalSize}px`, position: "relative" }}
        >
          {virtualRows.map((virtualRow) => {
            const row = rows[virtualRow.index];
            if (!row) return null;
            const active = virtualRow.index === activeIndex;
            return (
              <TableRow
                key={row.id}
                role="row"
                data-index={virtualRow.index}
                ref={virtualizer.measureElement}
                // Roving tabindex (WAI-ARIA APG grid pattern): exactly ONE
                // row is a tab stop at a time — the active one — and the
                // rest are reachable only via the arrow keys the hook above
                // handles. `aria-selected` names which row that is for a
                // screen reader; the focus ring is what names it visually.
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("a, button")) return;
                  onRowClick?.(row.original.id, "pointer");
                }}
                className={cn(
                  "group/row",
                  onRowClick && "cursor-pointer",
                  "focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset focus-visible:outline-none"
                )}
                style={{
                  display: "flex",
                  alignItems: "center",
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                {row.getVisibleCells().map((cell) => {
                  const meta = cell.column.columnDef.meta;
                  return (
                    <TableCell
                      key={cell.id}
                      role="gridcell"
                      style={{
                        width: `${cell.column.getSize() / 16}rem`,
                        flexShrink: 0,
                        flexGrow: meta?.grow ? 1 : 0,
                        ...pinStyle(cell.column),
                      }}
                      className={cn(
                        "truncate",
                        pinClass(cell.column, PINNED_CELL),
                        meta?.hideSm && "hidden sm:table-cell",
                        meta?.numeric && "text-right tabular-nums"
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  );
                })}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
