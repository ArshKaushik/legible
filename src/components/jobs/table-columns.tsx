import type { CellContext, ColumnDef } from "@tanstack/react-table";
import { COLUMNS, type ColumnId, type JobWithStatus } from "@/lib/columns";
import {
  CompValue,
  CompanyValue,
  FitValue,
  LocationValue,
  PlatformValue,
  PostedValue,
  PriorityValue,
  RoleValue,
  SeniorityValue,
  AiValue,
} from "./cells";
import { StatusSelect } from "./status-select";

/**
 * `COLUMNS` (phase 3a) stays pure data — accessors, widths, sort direction —
 * and `cells.tsx` (phase 3b) stays pure presentation — one component per
 * column, taking a row and nothing else. This is where the two meet, so
 * neither module has to know the other exists: 3a's own tests run under
 * plain `node`, which cannot render JSX, and 3b's cells are tested with
 * `renderToStaticMarkup` against a bare fixture row, not a TanStack context.
 */
type Renderer = (ctx: CellContext<JobWithStatus, unknown>) => React.ReactNode;

const CELL: Record<ColumnId, Renderer> = {
  pri: ({ row }) => <PriorityValue job={row.original} />,
  co: ({ row }) => <CompanyValue job={row.original} />,
  t: ({ row }) => <RoleValue job={row.original} />,
  ai: ({ row }) => <AiValue job={row.original} />,
  sen: ({ row }) => <SeniorityValue job={row.original} />,
  loc: ({ row }) => <LocationValue job={row.original} />,
  comp: ({ row }) => <CompValue job={row.original} />,
  plat: ({ row }) => <PlatformValue job={row.original} />,
  days: ({ row }) => <PostedValue job={row.original} />,
  fit: ({ row }) => <FitValue job={row.original} />,
  // A picker, not a read-only badge (2026-11-26): change a status without
  // opening the panel. The wrapper keeps its clicks and keys (including
  // those inside the menu, which React bubbles through the portal) from
  // reaching the row, which would open the panel or move the focus.
  status: ({ row }) => (
    <span
      className="flex"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <StatusSelect id={row.original.id} variant="cell" />
    </span>
  ),
};

/**
 * `COLUMNS` with a `cell` attached to each. Every other property — width,
 * `accessorFn`, `sortDescFirst`, `meta` — passes through unchanged, so this
 * can never drift from what 3a declared; it only ever adds the one thing 3a
 * deliberately left out.
 */
export const TABLE_COLUMNS: ColumnDef<JobWithStatus, unknown>[] = COLUMNS.map((col) => ({
  ...col,
  cell: CELL[col.id as ColumnId],
}));

if (TABLE_COLUMNS.some((c) => !c.cell)) {
  // Mirrors columns.ts's own "12 columns, no exceptions" guard: a column
  // added to COLUMNS with no matching entry in CELL would otherwise render
  // whatever TanStack's cell default is (the raw accessor value) with no
  // error at all — silent, not loud, exactly the failure mode 3a's own
  // runtime assertion exists to rule out.
  const missing = TABLE_COLUMNS.filter((c) => !c.cell).map((c) => c.id);
  throw new Error(`TABLE_COLUMNS is missing a cell renderer for: ${missing.join(", ")}`);
}
