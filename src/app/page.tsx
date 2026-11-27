import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Attention, Overview } from "@/lib/overview";
import { count, noun, plural } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { dataMode } from "@/lib/dev/worst-case";
import { getOverview } from "@/server/overview";

export const metadata: Metadata = { title: "Home" };

/**
 * Home: the whole project at a glance, and what needs you. Every figure is
 * one its linked page shows in full; nothing here is computed from a source
 * those pages do not already read (`src/lib/overview.ts`).
 *
 * Replaced the old `redirect("/jobs")` on 2026-11-25.
 */
export default async function HomePage({ searchParams }: PageProps<"/">) {
  const now = new Date();
  // Local date, matching the rail and the importer's `importedAt`.
  const today = now.toLocaleDateString("en-CA");
  const o = await getOverview(today, dataMode((await searchParams).data));

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-10">
        <header>
          <h1 className="text-3xl font-medium">Home</h1>
          <p className="text-muted-foreground mt-2 text-base">
            {now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
            {" · "}where you stand across roles, the plan and research
          </p>
        </header>

        <AttentionList items={o.attention} />
        <ApplyBand o={o} />
        <PlanBand o={o} />
        <ResearchBand o={o} />
      </div>
    </div>
  );
}

/* ─ needs attention ───────────────────────────────────────────────────── */

const DOT: Record<Attention["tone"], string> = {
  urgent: "bg-destructive",
  soon: "bg-foreground",
  note: "bg-muted-foreground/50",
};

function AttentionList({ items }: { items: Attention[] }) {
  return (
    <section aria-labelledby="attention">
      <SectionTitle id="attention">Needs attention</SectionTitle>
      {items.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nothing needs you right now.</p>
      ) : (
        <ul className="border-t">
          {items.map((a) => (
            <li key={a.text} className="border-b">
              <Link
                href={a.href}
                className="hover:bg-accent/50 focus-visible:ring-ring flex items-center gap-3 rounded-md px-2 py-2.5 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", DOT[a.tone])} />
                <span className="min-w-0 flex-1">{a.text}</span>
                <span className="sr-only">
                  {a.tone === "urgent" ? "(overdue)" : a.tone === "soon" ? "(due soon)" : ""}
                </span>
                <ChevronRight className="text-muted-foreground size-4 shrink-0" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ─ apply ─────────────────────────────────────────────────────────────── */

function ApplyBand({ o }: { o: Overview }) {
  const a = o.apply;
  return (
    <section aria-labelledby="apply">
      <SectionTitle id="apply">Apply</SectionTitle>
      <div className="grid gap-4 md:grid-cols-3">
        <Card href="/jobs" className="md:col-span-2">
          <CardLabel>Open roles</CardLabel>
          {a.total === 0 ? (
            // No harvest at all is not "0 match your filters" (break-ui #10).
            <>
              <p className="mt-3 text-sm">No roles yet</p>
              <p className="text-muted-foreground mt-1 text-sm leading-snug">
                Use Refresh jobs at the bottom of the sidebar to fetch them.
              </p>
            </>
          ) : (
            <>
              <p className="mt-3 text-5xl leading-none font-medium tabular-nums">
                {count(a.matching)}
              </p>
              <p className="text-muted-foreground mt-2 text-sm">match your filters</p>
              <p className="text-muted-foreground mt-5 text-xs tabular-nums">
                {count(a.p1)} priority 1 · {count(a.total)} in total ·{" "}
                {plural(a.companies, "company", "companies")}
                {a.added !== null ? ` · +${count(a.added)} new in the last refresh` : ""}
              </p>
            </>
          )}
          <p className={cn("mt-1 text-xs", a.stale ? "text-foreground" : "text-muted-foreground")}>
            {a.refreshed ? `Refreshed ${a.refreshed}${a.stale ? " · stale" : ""}` : "Not refreshed yet"}
          </p>
        </Card>

        <Card href="/pipeline">
          <CardLabel>Pipeline</CardLabel>
          {a.tracked === 0 ? (
            <>
              <p className="mt-3 text-sm">Nothing tracked yet</p>
              <p className="text-muted-foreground mt-1 text-sm leading-snug">
                Set a status from any role&apos;s detail panel and it shows up here.
              </p>
            </>
          ) : (
            <>
              <p className="mt-3 text-3xl leading-none font-medium tabular-nums">
                {count(a.tracked)}
              </p>
              <p className="text-muted-foreground mt-2 text-sm">
                {noun(a.tracked, "role", "roles")} tracked
              </p>
              <dl className="mt-4 flex flex-col gap-1 text-xs">
                {a.byStatus.map((s) => (
                  <div key={s.v} className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">{s.label}</dt>
                    <dd className="tabular-nums">{count(s.count)}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </Card>
      </div>
    </section>
  );
}

/* ─ plan ──────────────────────────────────────────────────────────────── */

function PlanBand({ o }: { o: Overview }) {
  const p = o.plan;
  const checkpoint =
    p.checkpoint.result === "pass"
      ? "passed"
      : p.checkpoint.result === "fail"
        ? "missed"
        : "not marked yet";
  return (
    <section aria-labelledby="plan">
      <SectionTitle id="plan">Plan</SectionTitle>
      <div className="grid gap-4 md:grid-cols-2">
        <Card href="/skill-analysis">
          <CardLabel>Skill Analysis</CardLabel>
          {p.movesTotal === 0 ? (
            <p className="text-muted-foreground mt-3 text-sm">No plan loaded yet</p>
          ) : (
            <p className="mt-3 text-sm">
              <span className="text-2xl font-medium tabular-nums">{p.movesDone}</span>
              <span className="text-muted-foreground">
                {" "}
                of {p.movesTotal} plan {noun(p.movesTotal, "move", "moves")} done
              </span>
            </p>
          )}
          {p.next ? (
            <p className="mt-3 text-sm leading-snug">
              <span className="text-muted-foreground">Next: </span>
              {p.next.id} {p.next.move}
              {p.next.due ? (
                <span className="text-muted-foreground tabular-nums"> · {p.next.due}</span>
              ) : null}
            </p>
          ) : null}
          {p.checkpoint.label ? (
            <p className="text-muted-foreground mt-1 text-xs">
              {p.checkpoint.label} checkpoint {checkpoint}
            </p>
          ) : null}
        </Card>

        <Card href="/social">
          <CardLabel>Social</CardLabel>
          {p.weeksTotal === 0 ? (
            <p className="text-muted-foreground mt-3 text-sm">No posting plan loaded yet</p>
          ) : (
            <p className="mt-3 text-sm">
              <span className="text-2xl font-medium tabular-nums">{p.weeksShipped}</span>
              <span className="text-muted-foreground">
                {" "}
                of {p.weeksTotal} posting {noun(p.weeksTotal, "week", "weeks")} shipped
              </span>
            </p>
          )}
          {p.nextWeek ? (
            <p className="mt-3 text-sm leading-snug">
              <span className="text-muted-foreground">Week {p.nextWeek.n}: </span>
              {p.nextWeek.big}
            </p>
          ) : null}
          {p.ideasTotal + p.chaptersTotal > 0 ? (
            <p className="text-muted-foreground mt-1 text-xs tabular-nums">
              {p.ideasPosted} of {plural(p.ideasTotal, "idea", "ideas")} posted · {p.chaptersRead}{" "}
              of {plural(p.chaptersTotal, "chapter", "chapters")} read
            </p>
          ) : null}
        </Card>
      </div>
    </section>
  );
}

/* ─ research ──────────────────────────────────────────────────────────── */

function ResearchBand({ o }: { o: Overview }) {
  const r = o.research;
  return (
    <section aria-labelledby="research">
      <SectionTitle id="research">Research</SectionTitle>
      <div className="grid divide-y rounded-lg border md:grid-cols-3 md:divide-x md:divide-y-0">
        <Stat
          href="/newgrad"
          label="New Grad 2027"
          value={r.eligible.length}
          unit={`open to you, of ${count(r.newgradTotal)} checked`}
          detail={r.eligible.join(", ")}
          empty={r.newgradTotal === 0 ? "Nothing checked yet" : undefined}
        />
        <Stat
          href="/funded"
          label="Recently funded"
          value={r.hiring}
          unit={`hiring designers, of ${count(r.fundedTotal)}`}
          detail={`${count(r.fundedTotal - r.hiring)} with no designer posted yet`}
          empty={r.fundedTotal === 0 ? "No companies listed yet" : undefined}
        />
        <Stat
          href="/companies"
          label="Companies"
          value={r.companies}
          unit="behind the board"
          empty={r.companies === 0 ? "None yet" : undefined}
        />
      </div>
    </section>
  );
}

/* ─ primitives ────────────────────────────────────────────────────────── */

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="text-muted-foreground mb-3 text-sm font-medium">
      {children}
    </h2>
  );
}

function CardLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-center justify-between text-sm font-medium">
      {children}
      <ChevronRight
        className="text-muted-foreground group-hover:text-foreground size-4 transition-colors"
        aria-hidden
      />
    </p>
  );
}

function Card({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group hover:bg-accent/40 focus-visible:ring-ring block rounded-lg border p-5 transition-colors focus-visible:ring-2 focus-visible:outline-none",
        className
      )}
    >
      {children}
    </Link>
  );
}

function Stat({
  href,
  label,
  value,
  unit,
  detail,
  empty,
}: {
  href: string;
  label: string;
  value: number;
  unit: string;
  detail?: string;
  /** Shown instead of the figure when the section has no data at all. */
  empty?: string;
}) {
  return (
    <Link
      href={href}
      className="group hover:bg-accent/40 focus-visible:ring-ring block p-5 transition-colors focus-visible:ring-2 focus-visible:outline-none"
    >
      <CardLabel>{label}</CardLabel>
      {empty ? (
        <p className="text-muted-foreground mt-3 text-sm">{empty}</p>
      ) : (
        <p className="mt-3 text-sm">
          <span className="text-2xl font-medium tabular-nums">{count(value)}</span>
          <span className="text-muted-foreground"> {unit}</span>
        </p>
      )}
      {detail && !empty ? (
        <p className="text-muted-foreground mt-1 text-xs leading-snug">{detail}</p>
      ) : null}
    </Link>
  );
}
