import type { ColumnDef, RowData } from "@tanstack/react-table";
import type { JobRow } from "./job";
import { statusRank, type JobStatus } from "./statuses";

/**
 * The eleven columns of the job board, and nothing else yet — no cells, no
 * sorting UI, no filtering. This module exists purely to fix the accessor
 * layer once, in one place, so widths, sort keys and the eventual cell
 * renderers cannot drift apart the way they did in the prototype.
 *
 * Originally twelve: Posted and Deadline were separate columns, folded into
 * one during 3c after looking at the rendered table showed Deadline
 * displaying the exact same staleness word Posted already carried. `dl`, a
 * real stated deadline, is non-null on 0 of the current 841 rows — the
 * master plan's own "judgement calls" section flagged this redundancy and
 * left the merge as a decision rather than deciding it. See
 * `postedLabel()` in `normalize.ts` for the merged text.
 *
 * `JobRow["status"]` does not exist on the harvest row — status is user
 * state, not harvest data — so the column reads it off a second argument via
 * `accessorFn`'s row, which phase 9 wires up. Until then it sorts everything
 * as untouched, which is a safe, visible default rather than a silent one.
 */

/** Column ids, in table order. Exported so 3b/3c cannot silently drop one. */
export const COLUMN_ORDER = [
  "pri", "co", "t", "sen", "loc", "comp",
  "plat", "days", "fit", "status", "live",
] as const;

export type ColumnId = (typeof COLUMN_ORDER)[number];

/**
 * `meta.hideSm` marks the three columns the prototype hid below its `sm`
 * breakpoint (`analysis/jobs.html` — `td.hide-sm` on Seniority, Location and
 * Posted; Deadline was the fourth, folded into Posted during 3c).
 *
 * Phase 11b was going to promote exactly these three into a narrow-screen
 * card list instead of hiding them — descoped per a 2026-09-16 product
 * decision that this is a desktop-only tool, so "hidden below `sm`" is now
 * the permanent behaviour, not a placeholder waiting on a card view.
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
    // Widened from 80: the merged text ("27d · aging", or "27d · due
    // 2026-10-01" on the rare row with a real dl) needs more room than a
    // bare "Nd" did. Deadline's freed 110px folds in here.
    size: 140,
    sortDescFirst: false,
    meta: { hideSm: true, numeric: true },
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
if (COLUMNS.length !== 11) {
  throw new Error(`COLUMNS must have exactly 11 entries, has ${COLUMNS.length}`);
}
