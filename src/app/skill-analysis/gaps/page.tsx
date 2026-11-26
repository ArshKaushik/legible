import type { Metadata } from "next";
import { Pair } from "@/components/layout/spread";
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
      <div className="flex flex-col gap-8">
        <header className="max-w-prose">
          <h1 className="text-3xl font-medium">Two axes, never averaged</h1>
          <p className="text-muted-foreground mt-2 text-base">
            Every skill gets two scores. Can you actually do it, from what you told me. And could
            a hiring manager check it in 90 seconds, from what exists online. The gap is whichever
            score is lower.
          </p>
        </header>

        {/* Charts side by side across the full width (2026-11-25), each at about
            the width bug #157 restored, instead of one capped column leaving the
            right third of the screen empty. */}
        <Pair>
          <section>
            <h2 className="mb-2 text-base font-medium">
              What you can do, against what anyone can verify
            </h2>
            <CapabilityScatter
              scatter={data.scatter}
              thresh={data.meta.thresh}
              legibilityShare={data.meta.legibility_share}
            />
          </section>

          <section>
            <h2 className="mb-2 text-base font-medium">Gap mass by rank</h2>
            <ParetoChart pareto={data.pareto} boundaryIndex={data.meta.pareto_boundary_index} />
          </section>
        </Pair>

        <Pair>
          <Prose html={prose[0]} />
          <Prose html={prose[1]} />
        </Pair>

        {/* Headings for the three per-gap detail tables — closing bug #168.
            The source's own `CONTENT.typeA/typeB/typeC` render with NO
            heading at all: `typeA` and `typeB` open directly on a `<table>`,
            and `typeC` opens mid-sentence with ", and unmovable by either
            axis" — the tail end of a sentence whose opening clause the
            converter (now gone) never captured. None of this is a 15c
            extraction defect: `analysis/dashboard.html`'s own `CONTENT`
            blob is byte-identical.

            The classification is real and sourced, not invented: the
            document's own top-of-file CSS comment names it explicitly —
            "`--leg` LEGIBILITY axis (Type B). 12 gaps, 70% of mass." and
            "`--cap` CAPABILITY axis (Type A). 6 gaps, 30% of mass."
            (`dashboard.html:36-37`) — and the row counts below match
            exactly (7 `<tr>` in `type-a.html` = 1 header + 6 data rows; 13
            in `type-b.html` = 1 + 12). "Type C" is not itself named in that
            comment, but the fragment's own surviving words — "unmovable by
            either axis" — name the residual category by elimination once A
            and B are accounted for. Titling it "outside either axis" reuses
            the document's own vocabulary rather than authoring new
            analysis, which is the line 15a's own extraction discipline
            draws (bug #168's note: writing a heading from nothing would be
            authoring, not porting). */}
        <Pair>
          <section>
            <h3 className="text-base font-medium">Type A — capability-bound</h3>
            <Prose html={prose[2]} className="mt-2" />
          </section>
          <section>
            <h3 className="text-base font-medium">Type B — legibility-bound</h3>
            <Prose html={prose[3]} className="mt-2" />
          </section>
          <section>
            <h3 className="text-base font-medium">Type C — outside either axis</h3>
            <Prose html={prose[4]} className="mt-2" />
          </section>
        </Pair>
      </div>
    </div>
  );
}
