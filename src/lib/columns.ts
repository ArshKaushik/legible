import type { ColumnDef, RowData } from "@tanstack/react-table";
import type { JobRow } from "./job";
import { statusRank, type JobStatus } from "./statuses";

/**
 * The twelve columns of the job board, and nothing else yet — no cells, no
 * sorting UI, no filtering. This module exists purely to fix the accessor
 * layer once, in one place, so widths, sort keys and the eventual cell
 * renderers cannot drift apart the way they did in the prototype.
 *
 * `JobRow["status"]` does not exist on the harvest row — status is user
 * state, not harvest data — so the column reads it off a second argument via
 * `accessorFn`'s row, which phase 9 wires up. Until then it sorts everything
 * as untouched, which is a safe, visible default rather than a silent one.
 */

/** Column ids, in table order. Exported so 3b/3c cannot silently drop one. */
export const COLUMN_ORDER = [
  "pri", "co", "t", "sen", "loc", "comp",
  "plat", "days", "dl", "fit", "status", "live",
] as const;

export type ColumnId = (typeof COLUMN_ORDER)[number];

/**
 * `meta.hideSm` marks the four columns the prototype hid below its `sm`
 * breakpoint (`analysis/jobs.html` — `td.hide-sm` on Seniority, Location,
 * Posted and Deadline). Phase 11b promotes exactly these four into the
 * narrow-screen card's detail list, so this flag is the single source both
 * the table and the card read from.
 */
declare module "@tanstack/react-table" {
  // Declaration merging requires matching the library's own type parameters
  // exactly, even though this augmentation's body does not reference them.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    hideSm?: boolean;
    /** Right-aligned, tabular-nums columns: pri, comp, days, fit. */
    numeric?: boolean;
  }
}

/**
 * A job row plus the one piece of state the harvest itself does not carry.
 * `null`/`undefined` status sorts as "untouched", ranked after every real
 * status — see `statusAccessor` below.
 */
export type JobWithStatus = JobRow & { status?: JobStatus | null };

/**
 * `status → statusRank(...)`, not the empty string the prototype fell
 * through to.
 *
 * `jobs.html:1127` lists `status` as a valid sort key but `sortKey()` has no
 * branch for it, so every comparison fell through to `(j["status"] || "")`
 * — always `""`, so sorting by Status was a silent no-op. Pipeline order
 * (`statusRank`) is what the picker, the pipeline grouping and this column
 * all now share, so "sort by status" means the same thing everywhere it
 * appears.
 */
function statusAccessor(row: JobWithStatus): number {
  return statusRank(row.status ?? null);
}

/**
 * `pri`, `fit`, `days` and `comp` are all numeric columns, so TanStack would
 * infer `sortDescFirst: true` for all four from their type alone — a plain
 * click on Days or Priority would then start newest/lowest-priority-number
 * first, which reads backwards for both.
 *
 * Only `fit` and `comp` read best high-first (`analysis/jobs.html:1121`,
 * `DEFDIR = { fit: -1, comp: -1 }`). Declaring `sortDescFirst: false` at the
 * table level (phase 3c/4a) handles `pri` and `days` for free; `fit` and
 * `comp` override it explicitly below, which is what this file exists to get
 * right exactly once.
 */
export const COLUMNS: ColumnDef<JobWithStatus, unknown>[] = [
  {
    id: "pri",
    header: "P",
    accessorKey: "pri",
    size: 40,
    sortDescFirst: false,
    meta: { numeric: true },
  },
  {
    id: "co",
    header: "Company",
    accessorKey: "co",
    size: 150,
  },
  {
    id: "t",
    header: "Role",
    accessorKey: "t",
    size: 280,
  },
  {
    id: "sen",
    header: "Seniority",
    accessorKey: "sen",
    size: 130,
    meta: { hideSm: true },
  },
  {
    id: "loc",
    header: "Location",
    // Nullable in the harvest; a null accessorKey read renders as
    // undefined, which is fine for display but not for sorting/filtering
    // predicates that expect a string.
    accessorFn: (row: JobWithStatus) => row.loc ?? "",
    size: 170,
    meta: { hideSm: true },
  },
  {
    id: "comp",
    header: "Comp",
    // Ported from `sortKey()`'s `comp → j.lo || 0` — sorts on the low bound,
    // which is the only figure every priced row has.
    accessorFn: (row: JobWithStatus) => row.lo ?? 0,
    size: 100,
    sortDescFirst: true, // the one of the four that keeps the inferred default
    meta: { numeric: true },
  },
  {
    id: "plat",
    header: "Platform",
    accessorKey: "plat",
    size: 110,
  },
  {
    id: "days",
    header: "Posted",
    // Ported from `sortKey()`'s `days → days == null ? 9999 : days` — a
    // never-posted row sorts to the end rather than to the top as `0` would.
    accessorFn: (row: JobWithStatus) => row.days ?? 9999,
    size: 80,
    sortDescFirst: false,
    meta: { hideSm: true, numeric: true },
  },
  {
    id: "dl",
    header: "Deadline",
    // Ported from `sortKey()`'s `dl → j.dl || "9999-99-99"` — an ISO-shaped
    // sentinel so a missing deadline still compares correctly against a real
    // date string without a separate numeric branch.
    accessorFn: (row: JobWithStatus) => row.dl ?? "9999-99-99",
    size: 110,
    meta: { hideSm: true },
  },
  {
    id: "fit",
    header: "Fit",
    accessorKey: "fit",
    size: 80,
    sortDescFirst: true, // the other of the two that keeps high-first
    meta: { numeric: true },
  },
  {
    id: "status",
    header: "Status",
    accessorFn: statusAccessor,
    size: 130,
  },
  {
    id: "live",
    header: "Live",
    accessorKey: "live",
    size: 90,
  },
];

// A column without an accessorKey/accessorFn is a TypeScript error under
// ColumnDef's own types, which is what makes the status bug above
// structurally unrepeatable rather than merely fixed once.
if (COLUMNS.length !== 12) {
  throw new Error(`COLUMNS must have exactly 12 entries, has ${COLUMNS.length}`);
}
