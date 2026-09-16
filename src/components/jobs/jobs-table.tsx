"use client";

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
                return (
                  <TableHead
                    key={header.id}
                    style={{ width: header.getSize() }}
                    className={cn(
                      "truncate",
                      meta?.hideSm && "hidden sm:table-cell",
                      meta?.numeric && "text-right"
                    )}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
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
