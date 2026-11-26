import type { Metadata } from "next";
import { Spread } from "@/components/layout/spread";
import { DemandChart } from "@/components/skill-analysis/demand-chart";
import { Prose } from "@/components/skill-analysis/prose";
import { assertSkillAnalysisIntegrity, getProse, getSkillAnalysis } from "@/server/skill-analysis";

export const metadata: Metadata = { title: "Cuts" };

/**
 * `viewCuts` (`dashboard.html:4261–4280`) — `figDemand`, then `DATA.kills`'
 * nine items as plain item/reason rows. No table, no chart for the list
 * itself — the source's own choice (`:4272–4278`), kept as-is.
 */
export default async function SkillAnalysisCutsPage() {
  const [data, killlist] = await Promise.all([getSkillAnalysis(), getProse("killlist")]);
  await assertSkillAnalysisIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-6">
        <header className="max-w-prose">
          <h1 className="text-3xl font-medium">Cut on market relevance</h1>
          <p className="text-muted-foreground mt-2 text-base">
            {data.kills.length} things to stop doing, each with the number that killed it. Cut
            because employers do not ask for them, not because you are short of time.
          </p>
        </header>

        {/* The chart and its write-up on the left, where the chart keeps close to
            its drawn size; the kill list, which reads well narrow, beside them.
            The first pass put the chart in the narrow column and its labels
            shrank to ~6px (2026-11-25). */}
        <Spread
          sticky={false}
          aside={
              <div className="flex flex-col">
                {data.kills.map((k) => (
                  <div key={k.item} className="grid grid-cols-[1fr_2fr] gap-x-6 gap-y-1 border-t py-3">
                    <span className="text-sm font-medium">{k.item}</span>
                    <span className="text-muted-foreground text-sm">{k.why}</span>
                  </div>
                ))}
              </div>
          }
        >
          <DemandChart freq={data.freq} jdDistinct={data.meta.jd_distinct} />
          <Prose html={killlist} />
        </Spread>
      </div>
    </div>
  );
}
