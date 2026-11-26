import type { Metadata } from "next";
import { Spread } from "@/components/layout/spread";
import { DumbbellChart } from "@/components/skill-analysis/dumbbell-chart";
import { Claim, Prose } from "@/components/skill-analysis/prose";
import { assertSkillAnalysisIntegrity, getProse, getSkillAnalysis } from "@/server/skill-analysis";

export const metadata: Metadata = { title: "Scorecard" };

/** The five fragments `viewScorecard` renders, in its own order
 *  (`dashboard.html:4374`). */
const PROSE = [
  "scorecard-method",
  "scorecard-moved",
  "unrealised",
  "liability",
  "caveat",
] as const;

/**
 * `viewScorecard` (`dashboard.html:4364–4377`), labelled **Scorecard** in the
 * nav — the claim, the dumbbell, then five prose sections.
 *
 * Hosts exactly ONE graphic. The phase spec also assigns `figMoved` here;
 * `figMoved()` is called from `viewElicit` (`:4389`) and nowhere else, so it
 * is built into the Elicitation view instead. See the bug report's Phase 15d
 * entry — the fourth time a spec has placed a figure in the wrong view.
 */
export default async function SkillAnalysisScorePage() {
  const [data, ...prose] = await Promise.all([
    getSkillAnalysis(),
    ...PROSE.map((name) => getProse(name)),
  ]);
  await assertSkillAnalysisIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-6">
        <header className="max-w-prose">
          <h1 className="text-3xl font-medium">Scorecard</h1>
          <p className="text-muted-foreground mt-2 text-base">
            {data.scatter.length} skills, each scored twice. What you can do, and what anyone can
            verify.
          </p>
        </header>

        <Spread aside={<DumbbellChart scatter={data.scatter} />}>
          <Claim sub="The two were kept completely separate. That is what makes the split above a finding rather than a guess.">
            What you can do came only from what you told me. What people can see came only from
            your portfolio, GitHub and resume.
          </Claim>
          {prose.map((html, i) => (
            <Prose key={PROSE[i]} html={html} />
          ))}
        </Spread>
      </div>
    </div>
  );
}
