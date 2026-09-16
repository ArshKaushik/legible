import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { getFunded } from "@/server/harvest";
import type { Funded } from "@/lib/job";

export const metadata: Metadata = { title: "Recently funded" };

function Card({ c }: { c: Funded }) {
  return (
    <article className="rounded-md border p-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-semibold">{c.name}</h3>
        <Badge variant="secondary">{c.round}</Badge>
        {c.amount ? (
          <span className="text-sm tabular-nums">{c.amount}</span>
        ) : null}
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
        lede={`${rows.length} US companies that raised seed through Series B in the last twelve months. The ${cold.length} with no design role posted are the interesting half — a company that just raised and has no designer is where a founding-designer conversation starts.`}
      />

      <div className="flex flex-col gap-8">
        <section>
          <h2 className="text-base font-semibold">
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
          <h2 className="text-base font-semibold">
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
