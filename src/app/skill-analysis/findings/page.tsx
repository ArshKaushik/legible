import type { Metadata } from "next";
import { Spread } from "@/components/layout/spread";
import { GapWaffle } from "@/components/skill-analysis/gap-waffle";
import { Claim, Prose } from "@/components/skill-analysis/prose";
import { TwoByTwo } from "@/components/skill-analysis/two-by-two";
import { assertSkillAnalysisIntegrity, getProse, getSkillAnalysis } from "@/server/skill-analysis";

export const metadata: Metadata = { title: "Findings" };

/**
 * `viewFindings` (`dashboard.html:4348–4361`) — the claim, the waffle, the
 * 2×2, then the prose.
 *
 * The phase spec omitted this view from its Build section entirely despite
 * naming it in the phase title, and put `figSplit`/`figTwoByTwo` under the
 * Diagnosis view instead. Both figures are called from HERE
 * (`dashboard.html:4357–4358`); `viewGaps` calls neither. See the bug
 * report's Phase 15c entry.
 *
 * Unlike the other three "read once" views, this one is NOT wrapped in
 * `withProse` in the source's own VIEWS table (`:4437–4438`) — it renders
 * `proseBlock('findings')` inline as its last child, so the fragment appears
 * exactly once.
 */
export default async function SkillAnalysisFindingsPage() {
  const [data, findings] = await Promise.all([getSkillAnalysis(), getProse("findings")]);
  await assertSkillAnalysisIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-6">
        <header className="max-w-prose">
          <h1 className="text-3xl font-medium">Findings</h1>
          <p className="text-muted-foreground mt-2 text-base">
            The five things that matter, in the order they matter. Read this before anything else.
          </p>
        </header>

        <Spread
          aside={
            <>
              <GapWaffle pareto={data.pareto} />
              <TwoByTwo scatter={data.scatter} thresh={data.meta.thresh} />
            </>
          }
        >
          <Claim sub="Nothing here was scored by looking at your files. It came from what you actually said.">
            {data.meta.legibility_share}% of what is holding you back is that nobody can see what you
            can already do. It is not that you cannot do it.
          </Claim>
          <Prose html={findings} />
        </Spread>
      </div>
    </div>
  );
}
