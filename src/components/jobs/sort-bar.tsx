"use client";

import { X } from "lucide-react";
import type { Table as ReactTable } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { COLUMNS, type JobWithStatus } from "@/lib/columns";
import { cn } from "@/lib/utils";

/**
 * `Sorted by  [1 Posted newest first ×] [2 P 1 first ×]  [+ then by… ▾]  [reset sort]`
 *
 * Every affordance here is a thin call into a TanStack column method or
 * `table.setSorting` — the actual decision of WHICH method and WHICH
 * arguments to pass for each affordance is what phase 4b is actually testing,
 * and each one is pulled out as a named function below so the test file can
 * drive it against a real table instance without simulating a DOM click.
 */

/** The header text for a column id, read off `COLUMNS` so labels never drift from the table. */
export function columnLabel(id: string): string {
  const col = COLUMNS.find((c) => c.id === id);
  return typeof col?.header === "string" ? col.header : id;
}

/**
 * What a direction means for a given column, ported from the prototype's
 * `sortWord()` (`analysis/jobs.html:1157-1162`) but keyed on the column's
 * actual qualitative meaning rather than a blanket A-Z: `pri` is a rank, not
 * text; `days`/`fit`/`comp` are magnitudes; `status` is pipeline position
 * (statusRank), which "A to Z" would describe backwards.
 */
const SORT_WORD: Record<string, (desc: boolean) => string> = {
  pri: (desc) => (desc ? "5 first" : "1 first"),
  fit: (desc) => (desc ? "high first" : "low first"),
  comp: (desc) => (desc ? "high first" : "low first"),
  days: (desc) => (desc ? "oldest first" : "newest first"),
  status: (desc) => (desc ? "reverse pipeline order" : "pipeline order"),
};

export function sortWord(id: string, desc: boolean): string {
  const known = SORT_WORD[id];
  return known ? known(desc) : desc ? "Z to A" : "A to Z";
}

/* ─ the four affordances, each a named, independently testable function ── */

/**
 * Chip-label click: flip ONLY this level, leave the rest of the stack alone.
 *
 * This is NOT the same call a plain header click makes. TanStack's non-multi
 * toggle REPLACES the whole sort with just this column when it isn't already
 * the sort's own last entry — correct for a header click ("plain click always
 * replaces"), wrong for a chip, which represents one level of a stack the
 * user built on purpose. Passing `multi: true` takes the "toggle in place"
 * branch regardless of position: `old.map(d => d.id === id ? {...d, desc:
 * !d.desc} : d)`, so every other level passes through untouched.
 */
export function flipLevel(table: ReactTable<JobWithStatus>, id: string): void {
  table.getColumn(id)?.toggleSorting(undefined, true);
}

/**
 * `×`: remove only this level. `Column.clearSorting()` is TanStack's own
 * method for exactly this (`old.filter(d => d.id !== column.id)`) — no need
 * to hand-roll the filter.
 */
export function removeLevel(table: ReactTable<JobWithStatus>, id: string): void {
  table.getColumn(id)?.clearSorting();
}

/**
 * `+ then by…`: add a column as a new sort. Whether this REPLACES or APPENDS
 * depends on `soft` — the exact question `soft` exists to answer:
 *
 * - soft (untouched default): the first pick should become the user's own
 *   sort, not stack silently under a default they never chose. `multi: false`
 *   takes TanStack's replace branch.
 * - not soft (a real choice already stands): this dropdown's whole point is
 *   "and then sort by…", so `multi: true` appends a tiebreaker.
 */
export function addLevel(table: ReactTable<JobWithStatus>, id: string, soft: boolean): void {
  table.getColumn(id)?.toggleSorting(undefined, !soft);
}

/**
 * `reset sort`. Calls `setSorting([])`, NOT `setSorting(DEFAULT_SORTING)` —
 * the two look like they'd do the same thing but do not. `jobs-view`'s
 * `onSortingChange` runs every update through `resolveSorting()`, which
 * treats an EMPTY array as the signal to restore the soft default; handing
 * it `DEFAULT_SORTING` directly is a non-empty array and would be treated as
 * an explicit choice (`soft: false`), so the button would immediately
 * re-render itself instead of disappearing. This is the same mechanism
 * "removing the last level" already uses.
 */
export function resetSort(table: ReactTable<JobWithStatus>): void {
  table.setSorting([]);
}

/** Columns not already part of the active sort — the dropdown's option list. */
function remainingColumns(table: ReactTable<JobWithStatus>) {
  const sorted = new Set(table.getState().sorting.map((s) => s.id));
  return table.getAllColumns().filter((c) => c.getCanSort() && !sorted.has(c.id));
}

export function SortBar({
  table,
  soft,
}: {
  table: ReactTable<JobWithStatus>;
  soft: boolean;
}) {
  const sorting = table.getState().sorting;
  const stacked = sorting.length > 1;

  return (
    <div className={cn("flex flex-wrap items-center gap-2 py-1 text-xs", "select-none")}>
      <span className="text-muted-foreground">Sorted by</span>

      {sorting.map((level, i) => (
        <span
          key={level.id}
          className="bg-muted/40 inline-flex items-center gap-1 rounded-full border px-2 py-0.5"
        >
          {stacked ? (
            <span className="text-muted-foreground tabular-nums">{i + 1}</span>
          ) : null}
          <button
            type="button"
            onClick={() => flipLevel(table, level.id)}
            className="hover:text-foreground focus-visible:ring-ring rounded-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            {columnLabel(level.id)} {sortWord(level.id, level.desc)}
          </button>
          <button
            type="button"
            aria-label={`Remove ${columnLabel(level.id)} from sort`}
            onClick={() => removeLevel(table, level.id)}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <X className="size-3" aria-hidden />
          </button>
        </span>
      ))}

      <Select
        value={null}
        onValueChange={(id) => {
          if (typeof id === "string") addLevel(table, id, soft);
        }}
      >
        {/* The placeholder text is the only visible label this control ever
            shows — it never actually displays a "chosen" value, since
            picking one adds a sort chip and this resets. `aria-label`
            rather than a separate `<Label>` element, since there is
            nothing else on the page for one to sit next to. Axe's
            button-name check on /jobs caught this alongside the twelve
            filter selects with the same underlying gap. */}
        <SelectTrigger size="sm" className="h-6 border-dashed" aria-label="Add a sort column">
          <SelectValue placeholder="+ then by…" />
        </SelectTrigger>
        <SelectContent>
          {remainingColumns(table).map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {columnLabel(c.id)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {!soft ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs"
          onClick={() => resetSort(table)}
        >
          reset sort
        </Button>
      ) : null}
    </div>
  );
}
