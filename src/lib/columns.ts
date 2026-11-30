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
  "pri", "co", "t", "ai", "sen", "loc", "comp",
  "plat", "days", "fit", "status",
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
    /** Takes whatever width the table has left over, so a wide window shows
     *  no empty band to the right of the last column (2026-11-26). */
    grow?: boolean;
    /** Stays put when the table scrolls sideways (P, Company, Role), so a
     *  row is always identifiable (2026-11-26). Leading columns only. */
    pin?: boolean;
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
/**
 * The widths below sum to **1159px**, which is not arbitrary: a 1440px window
 * leaves 1168px for the table (1440 − 206px rail − 64px page padding − the
 * container's own border), so all eleven columns fit with no horizontal
 * scroll at the size this project verifies against.
 *
 * Every width also has to fit its own HEADER, not just its cell content:
 * each header carries a 12px sort chevron plus a 4px gap, which on the
 * narrowest columns is most of the budget. Two rounds of screenshots were
 * needed to find that — "Status" truncated to "S…" at 56px, and "P" and
 * "Live" at 40/56px showed a sort arrow with no readable label at all.
 *
 * They summed to 1420 until phase 9's visual sweep measured it: at 1440px
 * only five columns were reachable, and Fit and Status — the two most
 * decision-relevant columns, and the whole point of phase 9 — were off
 * screen behind a scrollbar. Four of the trims are things that had simply
 * stopped being true:
 *
 * - `status` 130 → 76: the table renders status ICON-ONLY (a 20px badge;
 *   full labels live in the picker and the panel). 130 was sized for a label
 *   this cell never draws — though 56 proved too far, because the HEADER
 *   still has to read "Status" next to its sort chevron, which a screenshot
 *   caught truncated to "S…".
 * - `live` 90 → 56: renders NOTHING on 825 of 841 rows, and at most the word
 *   "closed" or a 14px glyph on the rest.
 * - `fit` 80 → 64: the 3px meter bar it was sized for was removed (#99), so
 *   it now draws at most three digits.
 * - `days` 140 → 105: it inherited Deadline's width when the two merged in
 *   3c, and "62d · stale" never needed it.
 *
 * Narrower windows still scroll horizontally, which is the correct escape
 * hatch — and that scrollbar is now actually visible (#97).
 */
export const COLUMNS: ColumnDef<JobWithStatus, unknown>[] = [
  {
    id: "pri",
    header: "P",
    accessorKey: "pri",
    size: 52,
    sortDescFirst: false,
    meta: { numeric: true, pin: true },
  },
  {
    id: "co",
    header: "Company",
    accessorKey: "co",
    // 132 (2026-11-26): makes room for the AI-facing column.
    size: 132,
    meta: { pin: true },
  },
  {
    id: "t",
    header: "Role",
    accessorKey: "t",
    // 160 (2026-11-26): the floor, not the width: Role grows into any spare room.
    size: 160,
    // The column that grows: a job title is the text most often cut to two
    // lines, so spare width does the most good here.
    meta: { grow: true, pin: true },
  },
  {
    // Its own column since 2026-11-26. It was an "AI" tag after the title
    // on 298 of 789 rows, which cost the title room on exactly those rows.
    id: "ai",
    header: "AI-facing",
    accessorKey: "ai",
    // 96: the header and its sort glyph (88 cut it to "AI-faci…"); the cell
    // is one short word.
    size: 96,
  },
  {
    id: "sen",
    header: "Seniority",
    accessorKey: "sen",
    // 102, down from 110: "Not stated" is its longest label, and the 8px
    // lets Live keep its full header after Status widened (bug #204).
    size: 102,
    meta: { hideSm: true },
  },
  {
    id: "loc",
    header: "Location",
    // Nullable in the harvest; a null accessorKey read renders as
    // undefined, which is fine for display but not for sorting/filtering
    // predicates that expect a string.
    accessorFn: (row: JobWithStatus) => row.loc ?? "",
    size: 142,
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
    // 100 (2026-11-26): "SmartRecruiters" still fits.
    size: 100,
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
    // 80 (2026-11-26): two short stacked lines now, not "27d · aging".
    size: 80,
    sortDescFirst: false,
    meta: { hideSm: true, numeric: true },
  },
  {
    id: "fit",
    header: "Fit",
    accessorKey: "fit",
    size: 64,
    sortDescFirst: true, // the other of the two that keeps high-first
    meta: { numeric: true },
  },
  {
    id: "status",
    header: "Status",
    accessorFn: statusAccessor,
    // 136 (2026-11-26): the cell is a status picker showing the name beside
    // its icon, and "Save for later" with the picker's chevron needs it
    // (measured at 131 + padding). The removed Live column gave back 64.
    size: 136,
  },
];

// A column without an accessorKey/accessorFn is a TypeScript error under
// ColumnDef's own types, which is what makes the status bug above
// structurally unrepeatable rather than merely fixed once.
// 10 since 2026-11-26, when Live was removed (it was empty under the
// default Posting filter; the Posted cell now says closed or unverified).
// 11 again from the same day: AI-facing moved out of the Role cell.
if (COLUMNS.length !== 11) {
  throw new Error(`COLUMNS must have exactly 11 entries, has ${COLUMNS.length}`);
}
