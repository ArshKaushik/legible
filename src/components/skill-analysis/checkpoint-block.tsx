"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import type { MonthRow } from "@/lib/skill-analysis";
import { useCheck } from "@/lib/use-status-store";

/**
 * The current month's checkpoint (`viewNow`, `dashboard.html:3132–3146`).
 * Read-only here — the Passed/Missed toggle that WRITES `state.checks`
 * belongs to the Calendar view (15c), which is also where the
 * `YYYY-MM`-vs-display-label key mismatch actually gets fixed at the write
 * site. This block only needs the already-normalised `month.key` to read.
 *
 * A missed checkpoint gets `--destructive` (already a broad, non-scarce
 * consumer everywhere in this app); a passed one gets no colour at all.
 * `--success` is deliberately NOT reused here — the top-level plan commits
 * it to exactly "one consumer forever: `offer`", and a passing checkpoint
 * is the expected, default outcome anyway. Flagging only the exception
 * (missed) matches the same "signal budget" reasoning `statuses.ts` already
 * uses for `live` rendering nothing on ~98% of rows.
 */
export function CheckpointBlock({ month }: { month: MonthRow }) {
  // Reads the SAME live `state.checks` the Calendar view (15c) writes to —
  // toggling Passed/Missed there updates this block without a reload, the
  // same cross-view guarantee `move.set` already gets between Now and Queue.
  const check = useCheck(month.key);
  return (
    <section className="border-t pt-5">
      <h2 className="text-base font-medium">Checkpoint, end of {month.m}</h2>
      <div
        className={cn(
          "mt-2 rounded-md border p-4",
          check === "fail" && "border-destructive/40 bg-destructive/5"
        )}
      >
        <p className="text-sm">{month.check}</p>
        <ul className="text-muted-foreground mt-2 flex flex-col gap-0.5 text-sm">
          {month.items.map((item) => (
            <li key={item}>— {item}</li>
          ))}
        </ul>
      </div>
      <p className="text-muted-foreground mt-2 text-sm">
        Mark it passed or missed on the{" "}
        <Link href="/skill-analysis/plan" className="text-foreground underline underline-offset-2 hover:no-underline">
          Calendar
        </Link>{" "}
        tab.
      </p>
    </section>
  );
}
