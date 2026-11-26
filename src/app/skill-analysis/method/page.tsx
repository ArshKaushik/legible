import type { Metadata } from "next";
import { Spread } from "@/components/layout/spread";
import { Claim, Prose } from "@/components/skill-analysis/prose";
import { assertSkillAnalysisIntegrity, getProse, getSkillAnalysis } from "@/server/skill-analysis";

export const metadata: Metadata = { title: "Method" };

/**
 * `viewMethod` (`dashboard.html:4394–4430`) — how this was built, and what
 * was corrected along the way.
 *
 * A DIFFERENT route from the job board's own `/method`
 * (`src/app/method/page.tsx`) — Next.js routes on the full path, and
 * `/skill-analysis/method` and `/method` share only a slug, not a URL, so
 * there is no collision. Checked before wiring this in, per the phase
 * spec's own instruction.
 *
 * The "What the pipeline had to solve" disclosure is hand-typed HTML
 * literally embedded in `viewMethod`'s own function body
 * (`:4409–4427`) — not part of `CONTENT` or `DATA`, so 15a's extraction
 * never touched it (it only pulled fields those two blobs actually
 * contain). Lifted here into `database/content/skill-analysis/pipeline-
 * notes.html`, verified byte-for-byte against the source, for the same
 * reason `figMoved`'s literal array became `moved-scores.json` in 15d:
 * content belongs in a content file, not embedded in a component.
 */
export default async function SkillAnalysisMethodPage() {
  const [data, corrections, pipelineNotes] = await Promise.all([
    getSkillAnalysis(),
    getProse("corrections"),
    getProse("pipeline-notes"),
  ]);
  await assertSkillAnalysisIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-6">
        <header className="max-w-prose">
          <h1 className="text-3xl font-medium">Method</h1>
          <p className="text-muted-foreground mt-2 text-base">
            How this was built, and what was corrected along the way.
          </p>
        </header>

        {/* Corrections on the left, the pipeline notes beside them, open by
            default now that they have their own column (2026-11-25). */}
        <Spread
          sticky={false}
          aside={
            <details className="group border-t pt-4" open>
              <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3">
                <span className="text-base font-medium">What the pipeline had to solve</span>
                <span className="text-muted-foreground text-xs">
                  {data.meta.jd_files} screenshots
                </span>
              </summary>
              <Prose html={pipelineNotes} className="mt-3" />
            </details>
          }
        >
          <Claim sub="What you can do came from talking to you. What people can see came from your files. Every claim about the market points at a specific job ad.">
            {data.meta.jd_distinct} job ads read from {data.meta.jd_files} screenshots. Every
            requirement quoted was checked back against the original, word for word.
          </Claim>
          <Prose html={corrections} />
        </Spread>
      </div>
    </div>
  );
}
