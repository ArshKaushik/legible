"use client";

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
import type { JobWithStatus } from "@/lib/columns";

/**
 * Stock `Table` primitives, `table-layout: fixed`, explicit widths from
 * `COLUMNS`. No sorting, filtering or virtualising — this is the shell those
 * attach to in phases 4, 5 and 7.
 *
 * `table-layout: fixed` is what makes column widths hold: with the browser's
 * default `auto` layout, each column re-measures against whatever rows are
 * currently rendered, so widths visibly jitter the moment the row set changes
 * — exactly what phases 5 and 7 do on every keystroke. Fixed layout commits to
 * the widths declared in `COLUMNS` up front and never re-measures.
 */
export function JobsTable({ table }: { table: ReactTable<JobWithStatus> }) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <Table style={{ tableLayout: "fixed", width: "100%" }}>
        <TableHeader>
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const meta = header.column.columnDef.meta;
                const sorted = header.column.getIsSorted();
                const canSort = header.column.getCanSort();
                const level = header.column.getSortIndex();
                const stacked = table.getState().sorting.length > 1;

                return (
                  <TableHead
                    key={header.id}
                    style={{ width: header.getSize() }}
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
                      meta?.numeric && "text-right"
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
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id}>
              {row.getVisibleCells().map((cell) => {
                const meta = cell.column.columnDef.meta;
                return (
                  <TableCell
                    key={cell.id}
                    className={cn(
                      "truncate",
                      meta?.hideSm && "hidden sm:table-cell",
                      meta?.numeric && "text-right tabular-nums"
                    )}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
