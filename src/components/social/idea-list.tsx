import type { Idea, Pillar } from "@/lib/social";
import { IdeaRow } from "./idea-row";

/**
 * Grouped by pillar in `Object.keys(pillars)` order, not alphabetical —
 * `pillars.json`'s own key order is the intended reading order
 * (`social.html:1065`, iterating `Object.keys(PL)` directly).
 */
export function IdeaList({
  ideas,
  pillars,
  onOpen,
}: {
  ideas: Idea[];
  pillars: Record<string, Pillar>;
  onOpen: (idea: Idea) => void;
}) {
  if (ideas.length === 0) {
    return <p className="text-muted-foreground text-sm">Nothing matches. Loosen a filter.</p>;
  }

  const byPillar = new Map<string, Idea[]>();
  for (const idea of ideas) {
    const list = byPillar.get(idea.pillar) ?? [];
    list.push(idea);
    byPillar.set(idea.pillar, list);
  }

  return (
    <div className="flex flex-col gap-6">
      {Object.keys(pillars)
        .filter((p) => byPillar.has(p))
        .map((p) => (
          <section key={p}>
            <h3 className="text-sm font-semibold">{pillars[p].name}</h3>
            <p className="text-muted-foreground mt-0.5 mb-2 text-xs">{pillars[p].note}</p>
            <div className="flex flex-col gap-1.5">
              {byPillar.get(p)!.map((idea) => (
                <IdeaRow key={idea.id} idea={idea} onOpen={() => onOpen(idea)} />
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}
