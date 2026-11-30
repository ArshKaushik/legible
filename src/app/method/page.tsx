import type { Metadata } from "next";
import { Pair, Spread } from "@/components/layout/spread";
import { Figure } from "@/components/viz/figure";
import { PlatformBars, PlatformBarsTable } from "@/components/viz/platform-bars";
import { getMeta, assertIntegrity } from "@/server/harvest";
import { PageHeader } from "@/components/page-header";
import { count, longDate, noun, plural } from "@/lib/labels";

export const metadata: Metadata = { title: "Method" };

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="text-2xl leading-none font-medium tabular-nums">{value}</p>
      <p className="text-muted-foreground mt-1.5 text-xs">{label}</p>
    </div>
  );
}

function Block({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t pt-5">
      <h2 className="text-base font-medium">{title}</h2>
      <div className="text-muted-foreground mt-2 flex max-w-prose flex-col gap-3 text-sm">
        {children}
      </div>
    </section>
  );
}

export default async function MethodPage() {
  const meta = await getMeta();
  await assertIntegrity();

  const platforms = Object.entries(meta.by_platform)
    .map(([platform, n]) => ({ platform, n }))
    .sort((a, b) => b.n - a.n);

  const n = count;

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader title="Method" className="mb-8">
        What this board covers, how it was built, and what it misses. The
        coverage is not exhaustive and this page says where.
      </PageHeader>

      <div className="flex flex-col gap-8">
        <section className="border-t pt-5">
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
            <Stat value={n(meta.companies_probed)} label="companies probed" />
            <Stat value={n(meta.boards_resolved)} label="job boards resolved" />
            <Stat value={n(meta.jobs_scanned)} label="open jobs scanned" />
            <Stat value={n(meta.n_jobs)} label="design roles kept" />
            <Stat value={n(meta.n_live)} label="live right now" />
            <Stat value={n(meta.n_withcomp)} label="with stated pay" />
          </div>
        </section>

        {/* Text and its chart side by side, then the remaining notes two
            across, instead of one reading column (2026-11-25). */}
        <Spread
          aside={
            <Figure
              claim={`${n(meta.n_jobs)} roles came from ${platforms.length} sources, and ${Math.round(
                ((platforms[0]?.n ?? 0) + (platforms[1]?.n ?? 0)) / meta.n_jobs * 100
              )}% of them from two.`}
              caption="Roles by platform"
              note={`Ashby, Greenhouse and Lever publish clean JSON APIs, so they dominate. Amazon and Meta needed their own harvesters. The ${n(meta.by_platform.corpus ?? 0)} saved job ads were captured by hand as screenshots before any of this existed.`}
              tableView={<PlatformBarsTable data={platforms} />}
            >
              <PlatformBars data={platforms} />
            </Figure>
          }
        >
          <Block title="How a role gets here">
            <p>
              Every row is fetched with <code className="bg-muted text-foreground rounded px-1 py-0.5 font-mono text-xs">curl</code>{" "}
              against a public job-board API and parsed as JSON. No language model
              sits anywhere in the retrieval path, which matters because pay
              figures and requirement text have to be exact. An earlier pass used
              a summarising fetch and it quietly paraphrased a Datadog posting —
              the match was real but the captured text had been rewritten.
            </p>
            <p>
              Descriptions are stored verbatim. Nothing on this board is a
              summary of a job ad.
            </p>
          </Block>
        </Spread>

        <Pair>
          <Block title="What it misses, by name">
            <p>
              The {plural(meta.unreachable.length, "company", "companies")} below{" "}
              {noun(meta.unreachable.length, "has", "have")} no public job-board
              API. They are named here with what happened rather than left out,
              because a silent omission reads as
              &ldquo;no jobs here&rdquo; and that would be false.
            </p>
            <ul className="flex flex-col gap-3">
              {meta.unreachable.map((u) => (
                <li key={u.co} className="border-l-2 pl-3">
                  <p className="text-sm font-medium">{u.co}</p>
                  <p className="text-muted-foreground mt-0.5 text-sm">{u.why}</p>
                </li>
              ))}
            </ul>
            <p>
              More broadly: Ashby, Greenhouse, Lever and SmartRecruiters are
              covered well. Workday, iCIMS and bespoke career sites are covered
              poorly, and any company outside the seed list is invisible
              regardless of how reachable its board is.
            </p>
          </Block>

          <Block title="Freshness, which is the real limitation">
            <p>
              Postings decay fast. Measured against the original 49-ad corpus,
              31% of saved reqs had closed within one to two months, and three of
              twelve captured inside a single week were already gone. A
              seven-day-old posting is a depreciating asset.
            </p>
            <p>
              This harvest ran on{" "}
              <span className="font-medium tabular-nums">
                {longDate(meta.pipelineGenerated ?? meta.generated)}
              </span>
              . Re-run it with <code className="bg-muted text-foreground rounded px-1 py-0.5 font-mono text-xs">pnpm refresh</code>.
            </p>
          </Block>

          <Block title="Fit and priority are sorting aids">
            <p>
              Both scores are computed from the skill assessment&rsquo;s own
              findings, and every component is shown in the detail panel so you
              can disagree with any one of them. They are there to order a long
              list, not to decide anything.
            </p>
            <p>
              Pay is shown only where the employer stated it — {n(meta.n_withcomp)}{" "}
              of {n(meta.n_jobs)} roles. It is never inferred from a range
              elsewhere on the board.
            </p>
          </Block>
        </Pair>
      </div>
    </div>
  );
}
