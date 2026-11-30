import type { Metadata } from "next";
import { Pair } from "@/components/layout/spread";
import { MoveTrack } from "@/components/skill-analysis/move-track";
import { getMoves, getProse, getSkillAnalysis } from "@/server/skill-analysis";
import { PageHeader } from "@/components/page-header";
import { Prose } from "@/components/skill-analysis/prose";
import { range } from "@/lib/labels";

export const metadata: Metadata = { title: "Moves" };

/**
 * `viewMoves` (`dashboard.html:4316–4345`). No checkbox anywhere in this
 * view — the prototype's own `isDone`/`setDone` never appear here; they
 * belong to Now and Queue (see the bug report's Phase 15b entry). Each
 * move is a native `<details>` disclosure needing no client JS at all: the
 * browser owns open/closed state, and the prototype does not persist it
 * either.
 */
export default async function SkillAnalysisMovesPage() {
  const [data, moves, artifacts] = await Promise.all([
    getSkillAnalysis(),
    getMoves(),
    getProse("artifacts"),
  ]);
  const queueById = new Map(data.queue.map((q) => [q.id, q]));

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-6">
        <PageHeader title="Six moves" className="mb-0">
          For each one: what to build, why that instead of the obvious alternative, how many
          hours, what finished looks like, what to post, and the two sentences you say in an
          interview.
        </PageHeader>

        <div className="max-w-prose border-t pt-5">
          <p className="text-base font-medium">
            Half your problem disappears in the first two, which take about a weekend and involve
            no learning at all.
          </p>
          <p className="text-muted-foreground mt-1 text-sm">
            Ordered by payoff per hour. Number three jumps the queue because it fixes something
            that could sink an interview at any moment.
          </p>
        </div>

        <MoveTrack queue={data.queue} />

        {/* Two across from xl (2026-11-25); each card opens on its own. */}
        <Pair className="gap-x-4 gap-y-2">
          {moves.map((m) => {
            const q = queueById.get(m.id);
            return (
              <details key={m.id} className="group rounded-md border px-4 py-3">
                <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3">
                  <span>
                    <span className="text-muted-foreground mr-2 tabular-nums">
                      {q?.n ?? "–"}
                    </span>
                    <span className="font-medium">
                      {m.id}. {m.title}
                    </span>
                  </span>
                  {q ? (
                    <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                      {range(q.lo, q.hi)} hrs
                    </span>
                  ) : null}
                </summary>
                {/* `m.html` is a finished fragment from a converter that no
                    longer exists (self-generated at analysis time, never
                    user input — the same trust boundary the source
                    document itself states, dashboard.html:2283-2284). */}
                <Prose
                  html={m.html}
                  className="mt-3 max-w-none [&_hr]:my-3 [&_table]:text-sm [&_td:first-child]:w-40 [&_td:first-child]:font-medium [&_td:first-child]:text-foreground"
                />
              </details>
            );
          })}
        </Pair>

        {/* Full width, not `max-w-prose`: this fragment is mostly a five-column
            table, which wrapped its headers inside a reading-width box. Its
            paragraphs keep the reading width. Through `Prose` (2026-11-26) so
            the table gets the same hairlines and left-aligned headers as every
            other fragment's; it was rendering with browser defaults. */}
        <Prose
          html={artifacts}
          className="mt-2 max-w-none [&_p]:max-w-prose [&_td:nth-child(3)]:whitespace-nowrap"
        />
      </div>
    </div>
  );
}
