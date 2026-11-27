"use client";

import { useMemo, useState } from "react";
import { count, plural } from "@/lib/labels";
import type { Idea, Pillar } from "@/lib/social";
import { ideaPasses } from "@/lib/social-filters";
import { useIdeas, usePostedMap } from "@/lib/use-status-store";
import { AddIdeaDialog } from "./add-idea-dialog";
import { IdeaFilterBar } from "./idea-filter-bar";
import { IdeaList } from "./idea-list";
import { useIdeaFilters } from "./use-idea-filters";
import { useOpenIdea } from "./use-open-idea";

/**
 * The detail panel itself is `IdeaSheetHost`, mounted once in
 * `/social/layout.tsx` — not rendered here. `/social/weeks` needs to open the
 * identical instance, so "which idea is open" lives in the URL
 * (`useOpenIdea`), shared by both routes, rather than local state only this
 * view could see. See `use-open-idea.ts`.
 */
export function IdeasView({
  ideas: harvestIdeas,
  pillars,
}: {
  ideas: Idea[];
  pillars: Record<string, Pillar>;
}) {
  const ideas = useIdeas(harvestIdeas);
  const pillarKeys = useMemo(() => Object.keys(pillars), [pillars]);
  const [filters] = useIdeaFilters(pillarKeys);
  const posted = usePostedMap();
  const [, setOpenId] = useOpenIdea();

  const visible = useMemo(
    () => ideas.filter((idea) => ideaPasses(idea, filters, (id) => Boolean(posted[id]))),
    [ideas, filters, posted]
  );

  const [addOpen, setAddOpen] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <IdeaFilterBar pillars={pillars} onAddIdea={() => setAddOpen(true)} />
      <p className="text-muted-foreground text-xs">
        {count(visible.length)} of {plural(ideas.length, "idea", "ideas")}
      </p>
      <IdeaList ideas={visible} pillars={pillars} onOpen={(idea) => setOpenId(idea.id)} />
      <AddIdeaDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
