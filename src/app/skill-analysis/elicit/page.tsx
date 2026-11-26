import type { Metadata } from "next";
import { Spread } from "@/components/layout/spread";
import { ElicitationRecord } from "@/components/skill-analysis/elicitation-record";
import { MovedScores } from "@/components/skill-analysis/moved-scores";
import { Claim } from "@/components/skill-analysis/prose";
import {
  assertSkillAnalysisIntegrity,
  getElicitation,
  getMovedScores,
} from "@/server/skill-analysis";

export const metadata: Metadata = { title: "Elicitation" };

/** "three"/"one" rather than "3"/"1" — these read inside a sentence. */
const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six"];
const word = (n: number) => WORDS[n] ?? String(n);

/**
 * `viewElicit` (`dashboard.html:4380–4391`) — the claim, `figMoved`, then the
 * record itself.
 *
 * **`figMoved` belongs here**, not on the Scorecard view the phase spec
 * assigns it to: `figMoved()` is called at `:4389`, inside this function, and
 * nowhere else. See the bug report's Phase 15d entry.
 *
 * The claim's counts are DERIVED. The source hardcodes "Two scores went up…
 * Two stayed put", which contradicts both its own chart caption ("Three went
 * up… One went down") and the data underneath them (3 up, 1 down, 0 held) —
 * a stale sentence sitting directly above the figure that disproves it.
 * Deriving both from `moved-scores.json` makes the contradiction
 * unrepresentable rather than merely corrected today.
 */
export default async function SkillAnalysisElicitPage() {
  const [elicitation, moved] = await Promise.all([getElicitation(), getMovedScores()]);
  await assertSkillAnalysisIntegrity();

  const up = moved.filter((r) => r.now > r.was).length;
  const held = moved.filter((r) => r.now === r.was).length;
  const down = moved.filter((r) => r.now < r.was).length;

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-6">
        <header className="max-w-prose">
          <h1 className="text-3xl font-medium">Elicitation</h1>
          <p className="text-muted-foreground mt-2 text-base">
            Your answers, quoted, with the score each one produced and why.
          </p>
        </header>

        {/* The record is long and the score changes are what it explains, so
            the claim and the moved scores stay in view beside it (2026-11-25). */}
        <Spread
          aside={
            <>
              <Claim sub="The one that matters most: you could not explain the MCP, which is the most eye-catching thing on your portfolio.">
                {word(up)} scores went up because your answers were specific.{" "}
                {held > 0
                  ? `${word(held)} stayed put because they were not.`
                  : `${word(down)} went down because ${down === 1 ? "it was" : "they were"} not.`}
              </Claim>
              <MovedScores rows={moved} />
            </>
          }
        >
          <ElicitationRecord elicitation={elicitation} />
        </Spread>
      </div>
    </div>
  );
}
