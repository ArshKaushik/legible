"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { QueueRow } from "@/lib/skill-analysis";
import { dueText, formatISODate, parseISODate } from "@/lib/skill-analysis-dates";
import { useMovesMap } from "@/lib/use-status-store";
import { range } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { MoveCheckbox } from "./move-checkbox";

type SortKey = "n" | "hours" | "deadline" | "type";
type Sort = { key: SortKey; dir: 1 | -1 };

const AXIS_LABEL: Record<string, string> = { B: "B legibility", A: "A capability" };

function axisLabel(type: string): string {
  return AXIS_LABEL[type] ?? "A + B";
}

/**
 * Hoisted to module scope rather than defined inside `QueueView` — the
 * React Compiler rejects a component declared during another component's
 * render (`react-hooks/static-components`): a nested definition is
 * recreated every render, which resets whatever internal state it would
 * otherwise hold. Takes `sort`/`onToggle` explicitly instead of closing
 * over `QueueView`'s own state.
 */
function SortHead({
  sortKey,
  label,
  className,
  sort,
  onToggle,
}: {
  sortKey: SortKey;
  label: string;
  className?: string;
  sort: Sort;
  onToggle: (key: SortKey) => void;
}) {
  const active = sort.key === sortKey;
  return (
    <TableHead
      className={cn("cursor-pointer select-none", className)}
      tabIndex={0}
      aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
      onClick={() => onToggle(sortKey)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle(sortKey);
        }
      }}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {active ? (
          sort.dir === 1 ? (
            <ArrowUp className="size-3" aria-hidden />
          ) : (
            <ArrowDown className="size-3" aria-hidden />
          )
        ) : null}
      </span>
    </TableHead>
  );
}

/**
 * The full six-row table (`viewQueue`, `dashboard.html:3184–3314`) —
 * genuinely a different view from `figTrack` (which lives in Moves, not
 * here; see the bug report's Phase 15b entry). Client-side sort by column,
 * defaulting to plan order (`n` ascending), with the same `move.set`
 * checkbox `QueueCompact` uses and a live progress summary that reacts to it.
 */
export function QueueView({ rows, now }: { rows: QueueRow[]; now: number }) {
  const [sort, setSort] = useState<Sort>({ key: "n", dir: 1 });
  const isPlanOrder = sort.key === "n" && sort.dir === 1;
  const moves = useMovesMap();

  const sorted = useMemo(() => {
    const compare = (a: QueueRow, b: QueueRow): number => {
      let va: number | string;
      let vb: number | string;
      if (sort.key === "hours") {
        va = a.lo;
        vb = b.lo;
      } else if (sort.key === "deadline") {
        va = parseISODate(a.deadline) ?? Infinity;
        vb = parseISODate(b.deadline) ?? Infinity;
      } else if (sort.key === "type") {
        va = a.type;
        vb = b.type;
      } else {
        va = a.n;
        vb = b.n;
      }
      if (va < vb) return -1 * sort.dir;
      if (va > vb) return 1 * sort.dir;
      return a.n - b.n; // stable tiebreak: always fall back to plan order
    };
    return rows.slice().sort(compare);
  }, [rows, sort]);

  const toggleSort = (key: SortKey) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));
  };

  const last = rows[rows.length - 1];
  let doneLo = 0;
  let doneHi = 0;
  let doneN = 0;
  for (const r of rows) {
    if (moves[r.id] === true) {
      doneLo += r.lo;
      doneHi += r.hi;
      doneN++;
    }
  }
  const totalLo = last.cum_lo;
  const totalHi = last.cum_hi;
  const frac = totalLo + totalHi ? (doneLo + doneHi) / (totalLo + totalHi) : 0;

  return (
    <>
      {/* The figures keep their cap (audit 31's "stat row"); the hairline
          under them runs the table's full width, so it doesn't stop mid-page. */}
      <div className="mb-4 border-b pb-4">
        <div className="grid max-w-2xl grid-cols-3 gap-4">
          <div>
            <p className="text-muted-foreground text-xs">Hours remaining</p>
            <p className="text-lg font-medium tabular-nums">
              {range(totalLo - doneLo, totalHi - doneHi)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Hours done</p>
            <p className="text-lg font-medium tabular-nums">
              {range(doneLo, doneHi)}
            </p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Moves cleared</p>
            <p className="text-lg font-medium tabular-nums">
              {doneN} of {rows.length}
            </p>
          </div>
          <div
            role="img"
            aria-label={`${Math.round(frac * 100)}% of planned hours cleared`}
            className="bg-muted col-span-3 h-1.5 overflow-hidden rounded-full"
          >
            <div className="bg-primary h-full" style={{ width: `${(frac * 100).toFixed(2)}%` }} />
          </div>
        </div>
      </div>

      {/* No outer `overflow-hidden`: `Table` already wraps itself in an
          `overflow-x-auto` container (`table.tsx`'s own `data-slot="table-
          container"`), and stacking a second, WIDTH-CONSTRAINED
          `overflow-hidden` div around that silently clips the two lowest-
          priority columns with no visible scrollbar — found by looking at a
          screenshot, not by any assertion. `#` and `Cumulative` additionally
          hide below `lg`, the same `hide-sm` intent the prototype's own
          markup states for exactly these two columns
          (`dashboard.html:3247,3257`), so the six columns that matter fit
          without scrolling at 1024px, and all eight show at 1440px+. */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">Done</TableHead>
              <SortHead
                sortKey="n"
                label="#"
                className="hidden text-right lg:table-cell"
                sort={sort}
                onToggle={toggleSort}
              />
              {/* Widths match the prototype's own `.qtbl` rule (`dashboard.html:253-254`,
                  `width:32%`/`width:20%`) — without them the browser sizes these two
                  text-heavy columns to their longest unwrapped line instead of wrapping,
                  which is what pushed the table past 1440px in the first place. */}
              <TableHead className="w-[32%]">Move</TableHead>
              <SortHead sortKey="type" label="Axis" sort={sort} onToggle={toggleSort} />
              <SortHead
                sortKey="hours"
                label="Hours"
                className="text-right"
                sort={sort}
                onToggle={toggleSort}
              />
              <TableHead className="hidden text-right lg:table-cell">Cumulative</TableHead>
              <TableHead className="w-[20%]">Unlocks</TableHead>
              <SortHead
                sortKey="deadline"
                label="Deadline"
                className="text-right"
                sort={sort}
                onToggle={toggleSort}
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((r) => {
              const due = dueText(r.deadline, now);
              return (
                <TableRow key={r.id}>
                  <TableCell>
                    <MoveCheckbox id={r.id} />
                  </TableCell>
                  <TableCell className="text-muted-foreground hidden text-right tabular-nums lg:table-cell">
                    {r.n}
                  </TableCell>
                  {/* `whitespace-normal` overrides the stock `TableCell`'s baked-in
                      `whitespace-nowrap` (`ui/table.tsx`) — without it the `w-[32%]`
                      above is inert, since nowrap text forces its own min-content
                      width regardless of any width hint on the column. */}
                  <TableCell className="font-medium whitespace-normal">
                    {r.id} {r.move}
                  </TableCell>
                  <TableCell>
                    <span className="text-xs">{axisLabel(r.type)}</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {range(r.lo, r.hi)}
                  </TableCell>
                  <TableCell className="text-muted-foreground hidden text-right tabular-nums lg:table-cell">
                    {range(r.cum_lo, r.cum_hi)}
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs whitespace-normal">
                    {r.unlocks}
                  </TableCell>
                  <TableCell className="text-right">
                    <p className="tabular-nums">
                      {r.deadline === "ongoing" ? "Ongoing" : formatISODate(r.deadline)}
                    </p>
                    {due ? <p className="text-muted-foreground text-xs">{due}</p> : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {!isPlanOrder ? (
        <p className="text-muted-foreground mt-2 text-sm">
          Sorted away from plan order. The cumulative column still follows the plan, not this
          sort.
        </p>
      ) : null}

      <p className="mt-4 max-w-prose text-sm">
        Half the total gap mass closes inside the first {rows[1].cum_lo} to {rows[1].cum_hi} hours,
        and none of it is learning. Clearing every move is {totalLo} to {totalHi} focused hours. M4
        sits third despite the worst return per hour in the set, because it retires a liability
        that fires on a schedule you do not control.
      </p>
    </>
  );
}
