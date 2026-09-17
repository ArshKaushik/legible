"use client";

import type { Idea, Pillar } from "@/lib/social";
import { useIdeas } from "@/lib/use-status-store";
import { IdeaSheet } from "./idea-sheet";
import { useOpenIdea } from "./use-open-idea";

/**
 * Mounted once, in `/social/layout.tsx`, so every route under `/social`
 * shares the exact same panel instance — see `use-open-idea.ts` for why.
 */
export function IdeaSheetHost({
  ideas: harvestIdeas,
  pillars,
}: {
  ideas: Idea[];
  pillars: Record<string, Pillar>;
}) {
  const ideas = useIdeas(harvestIdeas);
  const [openId, setOpenId] = useOpenIdea();
  const openIdea = ideas.find((i) => i.id === openId) ?? null;

  return (
    <IdeaSheet
      idea={openIdea}
      pillars={pillars}
      // Derived from the idea itself, not stored separately — the same rule
      // the prototype's own `openPanel` applied at click time
      // (`social.html:1094`), just recomputed here from whichever idea the
      // URL names rather than carried alongside it.
      initialTab={openIdea?.x || openIdea?.li ? "li" : "why"}
      onOpenChange={(open) => !open && setOpenId(null)}
    />
  );
}
