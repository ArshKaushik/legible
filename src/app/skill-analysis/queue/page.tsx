import type { Metadata } from "next";
import { QueueView } from "@/components/skill-analysis/queue-view";
import { now } from "@/lib/skill-analysis-dates";
import { assertSkillAnalysisIntegrity, getSkillAnalysis } from "@/server/skill-analysis";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Queue" };

export default async function SkillAnalysisQueuePage() {
  const data = await getSkillAnalysis();
  await assertSkillAnalysisIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader title="The queue" className="mb-6">
        Six things to do, in order. The first two take a weekend between them and close half the
        problem. Tick what you finish; the hours below update.
      </PageHeader>

      {/* No `max-w-*` here, unlike every prose page in this app — an
          eight-column data table constrained to reading width is exactly
          what silently clipped two columns with no visible scrollbar; see
          `queue-view.tsx`'s own note. The header above keeps `max-w-prose`
          since that IS body text. */}
      <QueueView rows={data.queue} now={now()} />
    </div>
  );
}
