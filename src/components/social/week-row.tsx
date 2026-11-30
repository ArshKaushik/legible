"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Idea, Week } from "@/lib/social";
import { useSetWeek, useWeek } from "@/lib/use-status-store";
import { cn } from "@/lib/utils";
import { useOpenIdea } from "./use-open-idea";

function PostButton({ label, idea }: { label: string; idea: Idea | undefined }) {
  const [, setOpenId] = useOpenIdea();
  if (!idea) return null;
  return (
    <div className="flex items-baseline gap-1.5 text-sm">
      <span className="font-medium">{label}: </span>
      <button
        type="button"
        onClick={() => setOpenId(idea.id)}
        className="text-left underline-offset-2 hover:underline"
      >
        {idea.title}
      </button>
    </div>
  );
}

/**
 * One week's row (`social.html:1196–1231`): the assigned substantial/light
 * posts (looked up by id against the SAME merged idea list `IdeasView`
 * reads, so a user-added idea referenced nowhere yet still resolves once it
 * exists), a shipped toggle, and a free-text result — written on blur, not
 * per keystroke, matching the prototype's own `onchange` (not `oninput`).
 */
export function WeekRow({
  week,
  bigIdea,
  lightIdea,
}: {
  week: Week;
  bigIdea: Idea | undefined;
  lightIdea: Idea | undefined;
}) {
  const log = useWeek(String(week.n));
  const { setWeek, pending } = useSetWeek();
  // Seeded from the store at mount, same rule `notes-field.tsx` uses and for
  // the same reason: an effect re-syncing this from `log.result` on every
  // store change would fight whoever is mid-sentence. Unlike a job's notes
  // field, this one is never reused across a different week within one
  // mount — each week gets its own `<WeekRow key={week.n}>` — so there is no
  // "switching rows" case to additionally guard against here.
  const [result, setResult] = useState(log?.result ?? "");

  return (
    <div className="flex gap-4 border-t py-4">
      <span className="text-muted-foreground w-6 shrink-0 text-sm font-medium tabular-nums">
        {week.n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <p className="text-sm font-medium">{week.move}</p>
        <PostButton label="Substantial" idea={bigIdea} />
        <PostButton label="Light" idea={lightIdea} />
        <p className="text-muted-foreground text-xs">Checkpoint: {week.check}</p>

        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {/* Default size (28px), the same height as the result field beside it. */}
          <Button
            type="button"
            variant={log?.shipped ? "secondary" : "outline"}
            disabled={pending}
            className={cn(pending && "opacity-70")}
            onClick={() => setWeek(String(week.n), { shipped: !log?.shipped })}
          >
            {log?.shipped ? "Shipped" : "Mark shipped"}
          </Button>
          <Input
            value={result}
            onChange={(e) => setResult(e.target.value)}
            onBlur={() => {
              if (result !== (log?.result ?? "")) setWeek(String(week.n), { result });
            }}
            placeholder="What it did, in your own words"
            className="h-7 min-w-48 flex-1 text-xs"
            aria-label={`Week ${week.n} result`}
          />
        </div>
      </div>
    </div>
  );
}
