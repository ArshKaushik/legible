"use client";

import { useMemo } from "react";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import type { JobRow } from "@/lib/job";
import { JobsTable } from "./jobs-table";
import { TABLE_COLUMNS } from "./table-columns";

/**
 * The orchestrator. For now it only holds `useReactTable` with
 * `getCoreRowModel` and renders — filter state, sort state and the
 * virtualiser (phases 4, 5, 7) attach here later. This file is the shell they
 * attach to, so it stays deliberately thin until they land.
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
  // already renders correctly (StatusBadge/StatusValue both default a
  // missing status to "none"/"untouched").
  const data = useMemo(() => jobs, [jobs]);

  // React Compiler flags this: useReactTable() returns new function
  // identities on every render, which it cannot safely auto-memoize, so it
  // skips this component rather than risk stale UI. That is correct — the
  // functions were never going to be stable regardless — so the warning is
  // expected, not a sign of a real problem.
  const table = useReactTable({
    data,
    columns: TABLE_COLUMNS,
    getRowId: (row) => row.id, // stable identity across data recreation
    getCoreRowModel: getCoreRowModel(),
  });

  return <JobsTable table={table} />;
}
