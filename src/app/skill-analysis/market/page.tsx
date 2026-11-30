import type { Metadata } from "next";
import { Spread } from "@/components/layout/spread";
import { ClusterChart } from "@/components/skill-analysis/cluster-chart";
import { FreqChart } from "@/components/skill-analysis/freq-chart";
import { Prose } from "@/components/skill-analysis/prose";
import { assertSkillAnalysisIntegrity, getProse, getSkillAnalysis } from "@/server/skill-analysis";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Market" };

/** `withProse(viewMarket, [...])`'s own order (`dashboard.html:4456`). */
const PROSE = ["corpus-patterns", "corpus-evolution", "corpus-2027"] as const;

/**
 * `viewMarket` (`dashboard.html:3949–4018`) — what the corpus screens on.
 *
 * Hosts the two charts phase 15's overview found that the top-level plan's
 * original "ten graphics" inventory missed entirely: the 34-row grouped
 * frequency bar and the six-cluster bar. Both were previously counted as
 * `<div style="width:N%">` percentage bars rather than `ChartContainer`
 * charts — see `FreqChart`'s and `ClusterChart`'s own notes. Neither
 * actually goes through `ChartContainer` (a hand-rolled `<svg>` in the
 * shared `Figure` frame instead, for the reason `FreqChart` documents), but
 * both now get the claim/note/tableView treatment every other graphic here
 * gets, which is the substance of "treat them as real charts" — a stock
 * frame, not a leftover unstyled div.
 */
export default async function SkillAnalysisMarketPage() {
  const [data, ...prose] = await Promise.all([
    getSkillAnalysis(),
    ...PROSE.map((name) => getProse(name)),
  ]);
  await assertSkillAnalysisIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-6">
        <PageHeader title="What the corpus screens on" className="mb-0">
          What the job ads actually ask for, across {data.meta.jd_distinct} job descriptions.
        </PageHeader>

        {/* Two long columns side by side (2026-11-25): the 34-row frequency chart
            on the left at its drawn size, the clusters and commentary on the
            right. Neither is sticky, since both are taller than a screen. */}
        <Spread
          sticky={false}
          aside={
            <>
              <ClusterChart clusters={data.clusters} />
              {/* The source hardcodes "Automated testing and CI/CD are both at
                  zero" — true today, verified against `data.freq`, but every
                  other frozen claim in this phase group turned out to be a
                  liability the moment the data moved, so this names whichever
                  capabilities are actually at zero rather than assuming it stays
                  these exact two. */}
              {(() => {
                const zero = data.freq.filter((f) => f.hard_pct === 0).map((f) => f.capability);
                if (zero.length === 0) return null;
                const joined = new Intl.ListFormat("en", { style: "long", type: "conjunction" }).format(
                  zero
                );
                // It opens the sentence, and the stored names are lower case.
                const list = joined[0].toUpperCase() + joined.slice(1);
                const closer =
                  zero.length === 1 ? "It is" : zero.length === 2 ? "Both are" : "All of it is";
                return (
                  <p className="max-w-prose text-sm">
                    {list} {zero.length === 1 ? "is" : "are"} at zero of {data.meta.jd_distinct}. Not
                    rare. Zero. {closer} on the cut list.
                  </p>
                );
              })()}

              {prose.map((html, i) => (
                <Prose key={PROSE[i]} html={html} />
              ))}
            </>
          }
        >
          {/* An explicit `h2` — found missing by 15f's axe sweep, which
              flagged `h1` jumping straight to `FreqChart`'s internal group
              `h3`s with nothing between. */}
          <h2 className="text-base font-medium">Demand by capability</h2>
          <FreqChart freq={data.freq} />
        </Spread>
      </div>
    </div>
  );
}
