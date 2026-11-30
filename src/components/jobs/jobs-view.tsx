"use client";

import { useCallback, useDeferredValue, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type OnChangeFn,
  type SortingState,
} from "@tanstack/react-table";
import { COLUMNS, type JobWithStatus } from "@/lib/columns";
import type { Company, Facets, JobRow } from "@/lib/job";
import { defaultFilters, buildFilterParsers, rowPasses } from "@/lib/filters";
import { useSearchBits } from "@/lib/use-search-bits";
import { mergeStatus } from "@/lib/status-merge";
import { useStatusMap } from "@/lib/use-status-store";
import {
  DEFAULT_SORTING,
  MAX_SORT_LEVELS,
  resolveSorting,
} from "@/lib/sort";
import { ActiveFilters, EmptyFilterState, NoRolesState } from "./active-filters";
import { FilterBar } from "./filter-bar";
import { JobsTable } from "./jobs-table";
import { RoleSheet } from "./role-sheet";
import { SortBar } from "./sort-bar";
import { TABLE_COLUMNS } from "./table-columns";
import { useJobFilters } from "./use-job-filters";

/**
 * When the board has less room than every column needs, the sideways scroll
 * hid Fit and Status, its two most important columns (break-ui #9). It then
 * drops Platform, Posted and AI-facing instead; all three stay in the
 * detail panel.
 *
 * Measured on the board itself, not the window (2026-11-26): a 1280px
 * window query ignored the sidebar, so the table still scrolled sideways
 * from 1280 to 1440px with the sidebar open, and hid columns needlessly
 * with it collapsed. The server snapshot assumes there is room.
 */
const NARROW_HIDDEN = { plat: false, days: false, ai: false };
/** Every column's width plus the table's 2px border, in rem (sizes are px at 16px). */
const NEEDED_REM = (COLUMNS.reduce((n, c) => n + (c.size ?? 150), 0) + 2) / 16;
function useFitsAllColumns(ref: React.RefObject<HTMLElement | null>): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const el = ref.current;
      if (!el) return () => {};
      const ro = new ResizeObserver(onChange);
      ro.observe(el);
      return () => ro.disconnect();
    },
    [ref]
  );
  return useSyncExternalStore(
    subscribe,
    () => {
      const el = ref.current;
      if (!el) return true;
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      return el.clientWidth >= NEEDED_REM * rem;
    },
    () => true
  );
}

/**
 * The orchestrator. Holds sort state and the table instance; the virtualiser
 * (phase 7) attaches here later.
 *
 * Explicitly NOT shadcn's "data-table" recipe: that pattern wires
 * `getPaginationRowModel`, and pagination is rejected on product grounds —
 * the priority ordinal and multi-level sort exist because the ORDER is the
 * information, and paging at 50 breaks scanning down until the rows stop
 * being worth your time.
 */
export function JobsView({
  jobs,
  facets,
  companies,
}: {
  jobs: JobRow[];
  facets: Facets;
  companies: Company[];
}) {
  // This is its own subscriber to the same nuqs keys `FilterBar` reads — see
  // `use-job-filters.ts`'s doc comment for why that is two calls, not one
  // piece of state passed down as a prop.
  const [filters, setFilters] = useJobFilters(facets);
  // `defaultFilters` is the same call `useJobFilters` makes internally to
  // seed nuqs — reusing it here (rather than a second literal) is what
  // keeps a single filter's "clear" (`onClear` below) and the reset button
  // returning to EXACTLY the same values, never a hand-copied approximation
  // of them.
  const defaults = useMemo(() => defaultFilters(buildFilterParsers(facets)), [facets]);

  // `useDeferredValue` lets React finish painting the search input (which
  // reads `filters.q` directly, synchronously, over in `FilterBar` — see
  // 5b) before starting the expensive re-render a bitset change triggers.
  // `useSearchBits` owns its OWN separate 150ms debounce on top of this —
  // two different concerns, not one mechanism doing double duty. This is
  // the phase-6 payoff: a substring that only appears in a job DESCRIPTION
  // now matches, which a client-side index could not do without shipping
  // the full 4.8MB corpus (the master plan's own rejected design).
  const deferredQ = useDeferredValue(filters.q);
  const bits = useSearchBits(deferredQ);

  // Status is merged in CLIENT-side, never joined into the RSC payload — a
  // server join would mean `revalidatePath` on every toggle, which re-ships
  // the 54KB row payload to change one cell. An 841-element map is ~0.2ms.
  //
  // Identity is what makes this cheap AND scroll-safe: the map only changes
  // when a status actually changes, and `getRowId`/`getItemKey` (3c, 7a) key
  // rows by the stable id, so the virtualiser keeps its offset across the
  // new array. That is phase 9's own acceptance test.
  const statusMap = useStatusMap();
  const withStatus = useMemo<JobWithStatus[]>(
    () => mergeStatus(jobs, statusMap),
    [jobs, statusMap]
  );

  // One AND-chain over the pre-sort data, per 5a — not 14 columnFilters.
  // `i` is the index into the FULL, unfiltered array, matching how phase 6's
  // bitset addresses rows: by position in the harvest, not by position among
  // rows that already passed every other filter. `hide actioned` reads
  // `row.status`, so this must run over the status-merged rows — it was a
  // no-op filter until now for want of that field.
  const data = useMemo(
    () => withStatus.filter((row, i) => rowPasses(row, i, filters, bits)),
    [withStatus, filters, bits]
  );


  // The scroll-reset signal, and ONLY that: a new object exactly when the
  // filters or the search bitset change. It used to be `data`'s own
  // identity, which held until phase 9 — merging status in also makes a new
  // array, so a status change reset scroll to the top, which is the one
  // thing phase 9's acceptance test says must not happen. Naming the real
  // signal is cheaper than keeping the coincidence true.
  const resetScrollOn = useMemo(() => ({ filters, bits }), [filters, bits]);

  const [sorting, setSorting] = useState<SortingState>(DEFAULT_SORTING);
  const boardRef = useRef<HTMLDivElement>(null);
  const wide = useFitsAllColumns(boardRef);
  const [soft, setSoft] = useState(true);

  // The FULL job, not just its id: the sheet's title/company render
  // instantly from data already on the client, and only desc/fitc/pric/
  // start/startx are lazily fetched (`use-job-detail.ts`). Looked up from
  // `withStatus` (the unfiltered array), not `data`, so the sheet stays
  // answerable even if the user changes a filter while it is open — and so
  // the role tab's Status row reads the live status rather than a stale
  // pre-merge row.
  const [openId, setOpenId] = useState<string | null>(null);
  // Opened from the keyboard (Enter on a row): the panel appears with no
  // animation, since keyboard actions are repeated too often to animate.
  const [openedByKeyboard, setOpenedByKeyboard] = useState(false);
  const openJob = openId ? (withStatus.find((j) => j.id === openId) ?? null) : null;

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
    state: { sorting, columnVisibility: wide ? {} : NARROW_HIDDEN },
    onSortingChange,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    // Registered but idle: no `columnFilters` state is ever set, so this
    // model is a pass-through. Filtering happens above, in the `data` memo,
    // per 5a's own reasoning — one predicate is faster and stays
    // unit-testable in isolation, against 12 columnFilters. Registering
    // this now means a future per-column filter UI does not need the table
    // restructured to add it.
    getFilteredRowModel: getFilteredRowModel(),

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

  const rows = table.getRowModel().rows;

  return (
    <div ref={boardRef} className="flex h-full min-h-0 flex-col gap-3">
      {/* The fit histogram that sat here (12b) was removed on 2026-11-25 at
          the user's request: the table is the product, and the "Fit ≥"
          slider in the filter bar already sets the same threshold. */}
      <FilterBar facets={facets} />
      {/* One line: the sort on the left; the count (and Reset, once anything
          differs from the defaults) on the right. Was two lines plus a row of
          filter chips. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <SortBar table={table} soft={soft} />
        <div className="ml-auto">
          <ActiveFilters
            filters={filters}
            defaults={defaults}
            count={rows.length}
            total={jobs.length}
            onReset={() => setFilters(null)}
          />
        </div>
      </div>
      {jobs.length === 0 ? (
        <NoRolesState />
      ) : rows.length === 0 ? (
        <EmptyFilterState
          filters={filters}
          defaults={defaults}
          onReset={() => setFilters(null)}
        />
      ) : (
        <JobsTable
          table={table}
          resetScrollOn={resetScrollOn}
          onRowClick={(id, via) => {
            setOpenedByKeyboard(via === "keyboard");
            setOpenId(id);
          }}
          onEscape={() => setOpenId(null)}
        />
      )}
      <RoleSheet
        job={openJob}
        jobs={withStatus}
        companies={companies}
        instant={openedByKeyboard}
        onOpenChange={(open) => !open && setOpenId(null)}
      />
    </div>
  );
}
