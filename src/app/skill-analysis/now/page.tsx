import type { Metadata } from "next";
import { Spread } from "@/components/layout/spread";
import { CheckpointBlock } from "@/components/skill-analysis/checkpoint-block";
import { GapSplit } from "@/components/skill-analysis/gap-split";
import { QueueCompact } from "@/components/skill-analysis/queue-compact";
import { currentMonth, now, quadCounts } from "@/lib/skill-analysis-dates";
import { assertSkillAnalysisIntegrity, getSkillAnalysis } from "@/server/skill-analysis";
import { PageHeader } from "@/components/page-header";
import { count, plural } from "@/lib/labels";

export const metadata: Metadata = { title: "Now" };

function Fact({ value, label }: { value: string | number; label: string }) {
  return (
    <div>
      <p className="text-2xl leading-none font-medium tabular-nums">{value}</p>
      <p className="text-muted-foreground mt-1.5 text-xs">{label}</p>
    </div>
  );
}

/**
 * `viewNow` (`dashboard.html:3078–3159`). Reads live server state twice, in
 * the sense that matters: `useMoveDone`/`useSetMoveDone` (inside
 * `QueueCompact`'s checkboxes) are the SAME `state.moves` the Queue view
 * writes to — checking a move off here and reloading `/skill-analysis/queue`
 * shows the identical tick, since both go through the one app-wide store.
 */
export default async function SkillAnalysisNowPage() {
  const data = await getSkillAnalysis();
  await assertSkillAnalysisIntegrity();

  const requestTime = now();
  const cm = currentMonth(data.months, requestTime);
  const q = quadCounts(data.scatter, data.meta.thresh);
  // The claim's own "twelve of eighteen" is `pareto` grouped by axis — the
  // same {legibility: 12, capability: 6} split 15a already verified backs
  // `figSplit`'s hardcoded waffle. Derived here rather than repeated as a
  // third hardcoded copy of the same two numbers.
  const legibilityGaps = data.pareto.filter((p) => p.axis === "legibility").length;

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-8">
        <PageHeader title="Your problem is visibility, not skill" className="mb-0">
          {count(legibilityGaps)} of {plural(data.pareto.length, "gap", "gaps")} are things you already do at the level
          the market requires. Nobody can verify them in ninety seconds.
        </PageHeader>

        {/* What to do on the left, where you stand on the right (2026-11-25). */}
        <Spread
          aside={
            <>
              <CheckpointBlock month={cm.month} />
              <div className="grid grid-cols-3 gap-6 border-t pt-5">
                <Fact
                  value={count(data.meta.jd_distinct)}
                  label={`job descriptions, from ${plural(data.meta.jd_files, "screenshot", "screenshots")}`}
                />
                <Fact value={count(data.meta.hard_reqs)} label="hard requirements counted" />
                <Fact
                  value={data.meta.total_gap_mass}
                  label={`total gap mass across ${plural(data.pareto.length, "gap", "gaps")}`}
                />
              </div>
            </>
          }
        >
          <GapSplit
            legibilityShare={data.meta.legibility_share}
            capabilityShare={data.meta.capability_share}
            legibilityCount={q.br}
          />

          <section>
            <h2 className="text-base font-medium">Do these three first</h2>
            <p className="text-muted-foreground mt-1 mb-3 text-sm">
              Ordered by leverage divided by hours. The first two are pure labelling and writing, no
              learning.
            </p>
            <QueueCompact rows={data.queue.slice(0, 3)} now={requestTime} />
          </section>
        </Spread>
      </div>
    </div>
  );
}
