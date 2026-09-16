"use client";

import { useMemo, useState } from "react";
import type { Idea, Pillar } from "@/lib/social";
import { ideaPasses } from "@/lib/social-filters";
import { useIdeas, usePostedMap } from "@/lib/use-status-store";
import { AddIdeaDialog } from "./add-idea-dialog";
import { IdeaFilterBar } from "./idea-filter-bar";
import { IdeaList } from "./idea-list";
import { IdeaSheet } from "./idea-sheet";
import { useIdeaFilters } from "./use-idea-filters";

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

  const visible = useMemo(
    () => ideas.filter((idea) => ideaPasses(idea, filters, (id) => Boolean(posted[id]))),
    [ideas, filters, posted]
  );

  const [openId, setOpenId] = useState<string | null>(null);
  const [initialTab, setInitialTab] = useState<"li" | "why">("li");
  const [addOpen, setAddOpen] = useState(false);

  const openIdea = ideas.find((i) => i.id === openId) ?? null;

  return (
    <div className="flex flex-col gap-4">
      <IdeaFilterBar pillars={pillars} onAddIdea={() => setAddOpen(true)} />
      <p className="text-muted-foreground text-xs">
        {visible.length} of {ideas.length} ideas
      </p>
      <IdeaList
        ideas={visible}
        pillars={pillars}
        onOpen={(idea) => {
          setInitialTab(idea.x || idea.li ? "li" : "why");
          setOpenId(idea.id);
        }}
      />
      <IdeaSheet
        idea={openIdea}
        pillars={pillars}
        initialTab={initialTab}
        onOpenChange={(open) => !open && setOpenId(null)}
      />
      <AddIdeaDialog open={addOpen} onOpenChange={setAddOpen} />
    </div>
  );
}
