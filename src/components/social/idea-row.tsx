"use client";

import type { Idea } from "@/lib/social";
import { usePosted } from "@/lib/use-status-store";
import { cn } from "@/lib/utils";

export function IdeaRow({ idea, onOpen }: { idea: Idea; onOpen: () => void }) {
  const posted = usePosted(idea.id);
  const liOnly = !idea.x && !!idea.li;
  // One quiet meta line instead of a pill per flag (2026-11-25).
  const tags = [
    idea.deident && "De-identified",
    idea.repeat && "Repeatable",
    liOnly && "LinkedIn only",
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "flex w-full items-center gap-3 rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-accent",
        posted && "opacity-60"
      )}
    >
      <span className="text-muted-foreground w-4 shrink-0 text-xs font-medium tabular-nums">
        {idea.pillar}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate", posted && "line-through")}>{idea.title}</span>
        <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
          {idea.source}
          {idea.mine ? <span className="text-foreground">· Your idea</span> : null}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        {tags.length ? (
          <span className="text-muted-foreground text-xs">{tags.join(" · ")}</span>
        ) : null}
        <span
          className={cn(
            "text-muted-foreground text-xs tabular-nums",
            idea.mins > 30 && "font-medium"
          )}
        >
          {idea.mins} min
        </span>
      </span>
    </button>
  );
}
