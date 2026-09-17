import type { Metadata } from "next";
import { CapabilityScatter } from "@/components/skill-analysis/capability-scatter";
import { ParetoChart } from "@/components/skill-analysis/pareto-chart";
import { Prose } from "@/components/skill-analysis/prose";
import { assertSkillAnalysisIntegrity, getProse, getSkillAnalysis } from "@/server/skill-analysis";

export const metadata: Metadata = { title: "Diagnosis" };

/** The five fragments the source appends via `withProse(viewGaps, [...])`
 *  (`dashboard.html:4440`), in its order. */
const PROSE = ["gap-method", "pareto-verdict", "type-a", "type-b", "type-c"] as const;

/**
 * `viewGaps` (`dashboard.html:3645–3724`), labelled **Diagnosis** in the nav.
 *
 * Hosts exactly TWO graphics, not the three the phase spec lists: the
 * scatter and the Pareto. `figTwoByTwo` and `figSplit` are called from
 * `viewFindings` (`:4357–4358`) and appear nowhere in this view — see the bug
 * report's Phase 15c entry.
 *
 * Wider than the app's other Skill Analysis pages: the scatter is square and
 * the Pareto has 18 labelled bars, and constraining either to reading width
 * is what bug #157 was. The prose fragments keep their own `max-w-prose`
 * from `Prose` itself, so only the charts get the extra room.
 */
export default async function SkillAnalysisGapsPage() {
  const [data, ...prose] = await Promise.all([
    getSkillAnalysis(),
    ...PROSE.map((name) => getProse(name)),
  ]);
  await assertSkillAnalysisIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex max-w-3xl flex-col gap-6">
        <header className="max-w-prose">
          <h1 className="text-2xl font-semibold">Two axes, never averaged</h1>
          <p className="text-muted-foreground mt-2 text-base">
            Every skill gets two scores. Can you actually do it, from what you told me. And could
            a hiring manager check it in 90 seconds, from what exists online. The gap is whichever
            score is lower.
          </p>
        </header>

        <section>
          <h2 className="mb-2 text-base font-semibold">
            What you can do, against what anyone can verify
          </h2>
          <CapabilityScatter
            scatter={data.scatter}
            thresh={data.meta.thresh}
            legibilityShare={data.meta.legibility_share}
          />
        </section>

        <section>
          <h2 className="mb-2 text-base font-semibold">Gap mass by rank</h2>
          <ParetoChart pareto={data.pareto} boundaryIndex={data.meta.pareto_boundary_index} />
        </section>

        {prose.map((html, i) => (
          <Prose key={PROSE[i]} html={html} />
        ))}
      </div>
    </div>
  );
}
