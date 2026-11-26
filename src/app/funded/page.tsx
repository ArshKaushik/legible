import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { roundLabel } from "@/lib/labels";
import { getFunded } from "@/server/harvest";
import type { Funded } from "@/lib/job";

export const metadata: Metadata = { title: "Recently funded" };

function Card({ c }: { c: Funded }) {
  return (
    <article className="rounded-md border p-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-medium">{c.name}</h3>
        {/* Quiet text, not a pill: every card has a round, so a badge on each
            only adds noise (2026-11-25). */}
        <span className="text-muted-foreground text-sm">
          {roundLabel(c.round)}
          {c.amount ? (
            <>
              {" · "}
              <span className="text-foreground tabular-nums">{c.amount}</span>
            </>
          ) : null}
        </span>
        <span className="text-muted-foreground ml-auto text-xs tabular-nums">
          {c.raised_date}
        </span>
      </div>
      <p className="text-muted-foreground mt-2 text-sm">{c.what}</p>
      {/* A plain list, not a `<dl>` — axe's own definition-list check caught
          this: these are three heterogeneous facts (location, investor,
          headcount), not term/value PAIRS of one kind, so there was never a
          `<dt>` to go with each `<dd>` — invalid HTML, not just a nitpick,
          since a screen reader announces "definition list" for something
          that isn't one. */}
      <ul className="text-muted-foreground mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {c.hq ? <li>{c.hq}</li> : null}
        {c.lead ? <li>led by {c.lead}</li> : null}
        {c.team_size ? <li>{c.team_size} people</li> : null}
      </ul>
      <div className="mt-3 flex gap-3 text-xs">
        {c.careers_url ? (
          <a
            href={c.careers_url}
            target="_blank"
            rel="noopener"
            className="underline underline-offset-4"
          >
            careers
          </a>
        ) : null}
        <a
          href={c.source_url}
          target="_blank"
          rel="noopener"
          className="text-muted-foreground hover:text-foreground underline underline-offset-4"
        >
          source
        </a>
      </div>
    </article>
  );
}

/**
 * "between Jun and Nov 2026", read from the data rather than written into the
 * copy: the lede used to say "the last twelve months" and "seed through
 * Series B", and both went stale the first time the list was re-researched.
 */
function raisedSpan(rows: Funded[]): string {
  const months = rows.map((r) => r.raised_date).filter(Boolean).sort();
  if (months.length === 0) return "recently";
  const fmt = (ym: string, withYear: boolean) =>
    new Date(`${ym}-01T00:00:00Z`).toLocaleString("en-US", {
      month: "short",
      ...(withYear ? { year: "numeric" } : {}),
      timeZone: "UTC",
    });
  const first = months[0];
  const last = months[months.length - 1];
  if (first === last) return `in ${fmt(first, true)}`;
  const sameYear = first.slice(0, 4) === last.slice(0, 4);
  return `between ${fmt(first, !sameYear)} and ${fmt(last, true)}`;
}

export default async function FundedPage() {
  const rows = await getFunded();
  const cold = rows.filter((r) => !r.has_design_role);
  const hiring = rows.filter((r) => r.has_design_role);
  const byDate = (a: Funded, b: Funded) =>
    (b.raised_date ?? "").localeCompare(a.raised_date ?? "");

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Recently funded"
        lede={`${rows.length} companies that raised a round ${raisedSpan(rows)}. The ${cold.length} with no design role posted are the interesting half — a company that just raised and has no designer is where a founding-designer conversation starts.`}
      />

      <div className="flex flex-col gap-8">
        <section>
          <h2 className="text-base font-medium">
            No design role posted{" "}
            <span className="text-muted-foreground font-normal tabular-nums">
              {cold.length}
            </span>
          </h2>
          <p className="text-muted-foreground mt-1 max-w-prose text-sm">
            The cold-approach list. This is also the route that most tolerates a
            May 2027 start date.
          </p>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {cold.sort(byDate).map((c) => (
              <Card key={c.name} c={c} />
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-base font-medium">
            Already hiring designers{" "}
            <span className="text-muted-foreground font-normal tabular-nums">
              {hiring.length}
            </span>
          </h2>
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {hiring.sort(byDate).map((c) => (
              <Card key={c.name} c={c} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
