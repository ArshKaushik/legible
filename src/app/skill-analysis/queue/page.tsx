import type { Metadata } from "next";
import { QueueView } from "@/components/skill-analysis/queue-view";
import { now } from "@/lib/skill-analysis-dates";
import { assertSkillAnalysisIntegrity, getSkillAnalysis } from "@/server/skill-analysis";

export const metadata: Metadata = { title: "Queue" };

export default async function SkillAnalysisQueuePage() {
  const data = await getSkillAnalysis();
  await assertSkillAnalysisIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <header className="mb-6 max-w-prose">
        <h1 className="text-2xl font-semibold">The queue</h1>
        <p className="text-muted-foreground mt-2 text-base">
          Six things to do, in order. The first two take a weekend between them and close half the
          problem. Tick what you finish; the hours below update.
        </p>
      </header>

      {/* No `max-w-*` here, unlike every prose page in this app — an
          eight-column data table constrained to reading width is exactly
          what silently clipped two columns with no visible scrollbar; see
          `queue-view.tsx`'s own note. The header above keeps `max-w-prose`
          since that IS body text. */}
      <QueueView rows={data.queue} now={now()} />
    </div>
  );
}
