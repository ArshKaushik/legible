"use client";

import type { MonthRow } from "@/lib/skill-analysis";
import { useCheck } from "@/lib/use-status-store";
import { cn } from "@/lib/utils";
import { CheckpointToggle } from "./checkpoint-toggle";

/**
 * One month of the plan (`viewPlan`'s `.month` row, `dashboard.html:4226–4255`
 * with its CSS at `:458–475`).
 *
 * A client component because the checkpoint's own left rule changes with
 * live state — the source's `.chk.pass` / `.chk.fail` — and that has to stay
 * in sync with the toggle without a reload, the same cross-view guarantee
 * `move.set` already gets between Now and Queue.
 *
 * `pass` is emphasised with `--foreground`, not a success colour. The source
 * uses its ink token here too, and the top-level plan reserves `--success`
 * for exactly one consumer forever (the `offer` job status) — the same
 * boundary 15b's `CheckpointBlock` upheld on the Now view.
 */
export function MonthPlanRow({
  month,
  isCurrent,
  isFirst,
}: {
  month: MonthRow;
  isCurrent: boolean;
  isFirst: boolean;
}) {
  const check = useCheck(month.key);

  return (
    <div
      className={cn(
        "grid gap-x-6 gap-y-1 px-3 py-4 md:grid-cols-[8.6em_minmax(0,1fr)]",
        isFirst ? "border-foreground border-t-2" : "border-t",
        isCurrent && "bg-muted/50"
      )}
    >
      <div>
        <p className="text-base font-medium">{month.m}</p>
        {isCurrent ? <p className="text-primary text-xs font-semibold">this month</p> : null}
      </div>
      <div>
        <ul className="mb-2.5 flex flex-col gap-0.5 text-sm">
          {month.items.map((item) => (
            <li key={item} className="text-muted-foreground">
              <span aria-hidden className="pr-2">
                —
              </span>
              <span className="text-foreground">{item}</span>
            </li>
          ))}
        </ul>
        <div
          className={cn(
            "max-w-prose border-l-2 pl-3",
            check === "pass" && "border-foreground",
            check === "fail" && "border-destructive",
            !check && "border-border"
          )}
        >
          <p className="text-muted-foreground text-xs">Checkpoint</p>
          <p className="mt-0.5 text-sm">{month.check}</p>
          <CheckpointToggle monthKey={month.key} />
        </div>
      </div>
    </div>
  );
}
