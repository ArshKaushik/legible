"use client";

import { count, plural } from "@/lib/labels";
import type { Idea, Week } from "@/lib/social";
import { useShippedCount } from "@/lib/use-status-store";
import { WeekRow } from "./week-row";

export function WeeksView({ weeks, ideaById }: { weeks: Week[]; ideaById: Map<string, Idea> }) {
  const shipped = useShippedCount();

  return (
    <div className="flex flex-col gap-1">
      <p className="text-muted-foreground text-xs">{count(shipped)} of {plural(weeks.length, "week", "weeks")} recorded</p>
      {/* A grid from lg (2026-11-25): twelve weeks in one capped column left
          the right half of the screen empty. */}
      <div className="grid gap-x-10 lg:grid-cols-2 2xl:grid-cols-3">
        {weeks
          .slice()
          .sort((a, b) => a.n - b.n)
          .map((week) => (
            <WeekRow
              key={week.n}
              week={week}
              bigIdea={ideaById.get(week.big)}
              lightIdea={ideaById.get(week.light)}
            />
          ))}
      </div>
    </div>
  );
}
