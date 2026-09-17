"use client";

import type { Idea, Week } from "@/lib/social";
import { useShippedCount } from "@/lib/use-status-store";
import { WeekRow } from "./week-row";

export function WeeksView({ weeks, ideaById }: { weeks: Week[]; ideaById: Map<string, Idea> }) {
  const shipped = useShippedCount();

  return (
    <div className="flex flex-col gap-1">
      <p className="text-muted-foreground text-xs">{shipped} of {weeks.length} weeks recorded</p>
      <div className="flex flex-col">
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
