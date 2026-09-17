import type { Metadata } from "next";
import { CorpusTable } from "@/components/skill-analysis/corpus-table";
import { Prose } from "@/components/skill-analysis/prose";
import { clusterLabel } from "@/lib/skill-analysis-corpus";
import { assertSkillAnalysisIntegrity, getProse, getSkillAnalysis } from "@/server/skill-analysis";

export const metadata: Metadata = { title: "Corpus" };

/**
 * `viewCorpus` (`dashboard.html:3803–3946`) — the 49-row corpus of job
 * descriptions, filterable and sortable, with a cluster legend above it and
 * `corpus_map` prose below.
 *
 * The legend keeps `DATA.clusters`' own order (A–F), unsorted — only the
 * Market view's cluster BAR is asked to sort by count (the phase spec's own
 * instruction), and the source's `key` row here iterates the array as-is
 * (`:3816–3818`).
 *
 * Full width, not `max-w-prose`: a 9-column filterable table is exactly what
 * bug #157 was about constraining to reading width.
 */
export default async function SkillAnalysisCorpusPage() {
  const [data, corpusMap] = await Promise.all([getSkillAnalysis(), getProse("corpus-map")]);
  await assertSkillAnalysisIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex max-w-4xl flex-col gap-6">
        <header className="max-w-prose">
          <h1 className="text-2xl font-semibold">The corpus</h1>
          <p className="text-muted-foreground mt-2 text-base">
            {data.meta.jd_distinct} distinct job descriptions recovered from {data.meta.jd_files}{" "}
            screenshots, with {data.meta.dup_pairs} duplicate pairs removed. Clustered on what the
            req asks for, never on its title.
          </p>
        </header>

        <div className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {data.clusters.map((c) => {
            const { letter, name } = clusterLabel(c.key);
            return (
              <span key={c.key}>
                <span className="text-foreground font-semibold">{letter}</span> {name}, {c.n}
              </span>
            );
          })}
        </div>

        <CorpusTable jds={data.jds} />

        {/* An explicit `h2` — 15f's axe sweep found `h1` jumping straight to
            `corpus-map.html`'s own `h3` ("How they relate") with nothing
            between. */}
        <h2 className="text-base font-semibold">How the corpus was categorized</h2>
        <Prose html={corpusMap} />
      </div>
    </div>
  );
}
