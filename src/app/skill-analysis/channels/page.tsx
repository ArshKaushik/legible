import type { Metadata } from "next";
import { Pair } from "@/components/layout/spread";
import { ChannelTimeline } from "@/components/skill-analysis/channel-timeline";
import { Prose } from "@/components/skill-analysis/prose";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { now } from "@/lib/skill-analysis-dates";
import { assertSkillAnalysisIntegrity, getProse, getSkillAnalysis } from "@/server/skill-analysis";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Channels" };

/** "tier 3-ish" → "Tier 3-ish": a cell starts a phrase, as in the stored
 *  "Desirability against probability" table below. */
const upperFirst = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** The order the source's own `withProse(viewChannels, [...])` uses
 *  (`dashboard.html:4443`). */
const PROSE = ["channels-prose", "lane"] as const;

/**
 * `viewChannels` (`dashboard.html:4166–4210`) — the timeline, then "what each
 * route costs you" as a table, then the two prose fragments.
 *
 * Not constrained to reading width: the timeline is a five-lane Gantt and the
 * table has five columns, one of which is a full sentence. Bug #157 was
 * exactly this — a wide table inside a prose-width container, clipped with no
 * scrollbar. `Prose` keeps its own `max-w-prose` internally, so the body text
 * still reads at the right measure.
 */
export default async function SkillAnalysisChannelsPage() {
  const [data, ...prose] = await Promise.all([
    getSkillAnalysis(),
    ...PROSE.map((name) => getProse(name)),
  ]);
  await assertSkillAnalysisIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-8">
        <PageHeader title="Five routes, one calendar" className="mb-0">
          Both times you got furthest, it ended on when you could start, not on how good you
          are. Only one of these routes has a native calendar that produces a signed offer
          before March 2027, and it expires in December.
        </PageHeader>

        <ChannelTimeline channels={data.channels} months={data.months} now={now()} />

        <section>
          <h2 className="mb-3 text-base font-medium">What each route costs you</h2>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                {/* `whitespace-normal` on the wordy headers: the stock
                    `TableHead` bakes in `whitespace-nowrap` (`ui/table.tsx`),
                    and "Chance of an offer before March 2027" held on one
                    line is what pushed this five-column table 50px past the
                    viewport at 1024px. It scrolled rather than clipped —
                    the container is `overflow-x-auto`, unlike bug #157's —
                    but a table that simply fits is better than one with a
                    scrollbar. */}
                <TableRow>
                  <TableHead>Route</TableHead>
                  <TableHead className="whitespace-normal">Desirability</TableHead>
                  <TableHead className="whitespace-normal">
                    Chance of an offer before March 2027
                  </TableHead>
                  <TableHead className="whitespace-normal text-right">Share of effort</TableHead>
                  <TableHead className="whitespace-normal">What you give up</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.channels.map((c) => (
                  <TableRow key={c.route}>
                    <TableCell className="font-medium whitespace-normal">{c.route}</TableCell>
                    <TableCell className="text-muted-foreground">{upperFirst(c.desirability)}</TableCell>
                    <TableCell className="whitespace-normal">{upperFirst(c.prob)}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.share}%</TableCell>
                    <TableCell className="text-muted-foreground whitespace-normal">
                      {c.gives_up}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="mt-4 max-w-prose text-sm">
            Desirability and probability disagree hard. Tier 1 is what you want; the two routes
            that clear the deadline are the New Grad calendar and startup conversion. The first
            hour of any week goes to the New Grad route until mid-December, because it is the only
            one with a hard expiry.
          </p>
        </section>

        {/* The source's prose fragments are independent sections, so from xl
            they sit two across instead of one capped column (2026-11-25). */}
        <Pair>
          {prose.map((html, i) => (
            <Prose key={PROSE[i]} html={html} />
          ))}
        </Pair>
      </div>
    </div>
  );
}
