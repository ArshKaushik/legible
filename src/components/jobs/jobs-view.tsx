"use client";

import { useMemo, useState } from "react";
import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type OnChangeFn,
  type SortingState,
} from "@tanstack/react-table";
import type { JobRow } from "@/lib/job";
import {
  DEFAULT_SORTING,
  MAX_SORT_LEVELS,
  resolveSorting,
} from "@/lib/sort";
import { JobsTable } from "./jobs-table";
import { SortBar } from "./sort-bar";
import { TABLE_COLUMNS } from "./table-columns";

/**
 * The orchestrator. Holds sort state and the table instance; filter state and
 * the virtualiser (phases 5 and 7) attach here later.
 *
 * Explicitly NOT shadcn's "data-table" recipe: that pattern wires
 * `getPaginationRowModel`, and pagination is rejected on product grounds —
 * the priority ordinal and multi-level sort exist because the ORDER is the
 * information, and paging at 50 breaks scanning down until the rows stop
 * being worth your time.
 */
export function JobsView({ jobs }: { jobs: JobRow[] }) {
  // JobRow has no `status` field — that is user state, added by phase 9's
  // provider. Until then every row is untouched, which the status column
  // already renders correctly.
  const data = useMemo(() => jobs, [jobs]);

  // Phase 5 swaps this for `useQueryState(sortParser)` once <NuqsAdapter> is
  // mounted; `sortParser` already exists and is tested, so that is a one-line
  // change rather than a re-think.
  const [sorting, setSorting] = useState<SortingState>(DEFAULT_SORTING);
  const [soft, setSoft] = useState(true);

  const onSortingChange: OnChangeFn<SortingState> = (updater) => {
    const next = typeof updater === "function" ? updater(sorting) : updater;
    const resolved = resolveSorting(next);
    setSorting(resolved.sorting);
    if (resolved.soft !== soft) setSoft(resolved.soft);
  };

  // React Compiler flags this: useReactTable() returns new function
  // identities on every render, which it cannot safely auto-memoize, so it
  // skips this component rather than risk stale UI. That is correct — the
  // functions were never going to be stable regardless — so the warning is
  // expected, not a sign of a real problem.
  const table = useReactTable({
    data,
    columns: TABLE_COLUMNS,
    getRowId: (row) => row.id, // stable identity across data recreation
    state: { sorting },
    onSortingChange,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),

    // THE TRAP. TanStack infers `sortDescFirst` from the first row's value
    // type, and `getAutoSortDir()` returns 'asc' only for STRINGS — every
    // other type, including numbers, infers desc-first. Five of these columns
    // produce numbers (`pri`, `comp`, `days`, `fit`, and `status`, whose
    // accessor returns `statusRank()`), so without this a plain click on
    // Priority would start at 5 and a plain click on Status would start at
    // "untouched". `fit` and `comp` are the only two that genuinely read
    // high-first, and they override this back to `true` in `columns.ts`.
    //
    // It also matters on an EMPTY table: with no first row, `getAutoSortDir`
    // sees `undefined` and infers desc for every column.
    sortDescFirst: false,

    // Both stay true; `resolveSorting` catches the empty case. These two
    // flags are coupled inside TanStack — see the note on `resolveSorting`.
    enableSortingRemoval: true,
    enableMultiRemove: true,
    maxMultiSortColCount: MAX_SORT_LEVELS,
  });

  return (
    <div className="flex flex-col gap-3">
      <SortBar table={table} soft={soft} />
      <JobsTable table={table} />
    </div>
  );
}
