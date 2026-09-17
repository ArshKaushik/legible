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
                <TableCell>
                  <p className="font-medium">
                    {r.id} {r.move}
                  </p>
                  <p className="text-muted-foreground text-xs">Unlocks: {r.unlocks}</p>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {r.lo}–{r.hi}
                </TableCell>
                <TableCell className="text-right">
                  <p className="tabular-nums">
                    {r.deadline === "ongoing" ? "ongoing" : formatISODate(r.deadline)}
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
