import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { QueueRow } from "@/lib/skill-analysis";
import { dueText, formatISODate } from "@/lib/skill-analysis-dates";
import { range } from "@/lib/labels";
import { MoveCheckbox } from "./move-checkbox";

/**
 * "Do these three first" (`queueRowCompact`, `dashboard.html:3161–3180`) —
 * the top 3 of `DATA.queue`, already in plan order, with the same
 * `move.set`-wired checkbox the full Queue table uses.
 */
export function QueueCompact({ rows, now }: { rows: QueueRow[]; now: number }) {
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">Done</TableHead>
            <TableHead>Move</TableHead>
            <TableHead className="text-right">Hours</TableHead>
            <TableHead className="text-right">Deadline</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const due = dueText(r.deadline, now);
            return (
              <TableRow key={r.id}>
                <TableCell>
                  <MoveCheckbox id={r.id} />
                </TableCell>
                {/* `whitespace-normal` overrides the stock `TableCell`'s
                    baked-in `whitespace-nowrap` — the same override
                    `queue-view.tsx` needed in 15b. Without it these two long
                    lines held on one row each and pushed the table 113px past
                    the viewport at 1024px. It scrolled rather than clipped
                    (the container is `overflow-x-auto`, not bug #157's
                    `overflow-hidden`), but a table that fits beats one with a
                    scrollbar. Found by sweeping every scroll container on
                    every Skill Analysis route at both desktop widths. */}
                <TableCell className="whitespace-normal">
                  <p className="font-medium">
                    {r.id} {r.move}
                  </p>
                  <p className="text-muted-foreground text-xs">Unlocks: {r.unlocks}</p>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {range(r.lo, r.hi)}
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
  );
}
