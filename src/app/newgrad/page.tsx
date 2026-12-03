import type { Metadata } from "next";
import { CircleCheck, CircleX, CircleHelp } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StatusSelect } from "@/components/jobs/status-select";
import { count, programLabel, sentence } from "@/lib/labels";
import { newGradStatusId } from "@/lib/newgrad";
import { getJobs, getNewGrad } from "@/server/harvest";

export const metadata: Metadata = { title: "New Grad 2027" };

/**
 * The research wrote its verdicts in capitals ("YES - open…", "Still NO…",
 * "CHANGED: …"). The icon already carries the verdict, so the words drop to
 * sentence case instead of shouting on every card. Only these three words,
 * and only as whole words, so a name or acronym in the finding is untouched.
 */
function calm(text: string): string {
  return text.replace(/\b(YES|NO|CHANGED)\b/g, (w, _word, at: number) =>
    at === 0 ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase()
  );
}

/** "none" and "none-open" are companies with no design programme this cycle. */
function hasProgram(type: string | undefined): boolean {
  return !!type && type !== "none" && type !== "none-open";
}

const VERDICT = { yes: "Eligible", no: "Not eligible", unknown: "Eligibility unclear" } as const;

export default async function NewGradPage() {
  // Eligible first, then unknown, then not eligible: the requisitions you can
  // act on should not sit below a list of companies that have none. `sort` is
  // stable, so the research order holds within each group.
  const rank = (v: boolean | null) => (v === true ? 0 : v === null ? 1 : 2);
  const rows = [...(await getNewGrad())].sort(
    (a, b) => rank(a.may2027_eligible) - rank(b.may2027_eligible)
  );
  const eligible = rows.filter((r) => r.may2027_eligible === true).length;
  // A card whose posting is also in Open roles shares that role's status
  // (`lib/newgrad.ts`), so one application is one record.
  const jobIdByUrl = new Map(
    (await getJobs()).filter((j) => j.url).map((j) => [j.url as string, j.id])
  );

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader
        title="New Grad 2027"
        lede={`${count(rows.length)} companies checked against their own careers sites, each finding citing what was enumerated. ${
          eligible === 0
            ? "Not one has a design early-career requisition a May 2027 graduate can apply to."
            : `${count(eligible)} of ${count(rows.length)} have a requisition you can apply to.`
        }`}
      />

      <div className="flex flex-col gap-4">
        {rows.map((r) => {
          const Icon =
            r.may2027_eligible === true
              ? CircleCheck
              : r.may2027_eligible === false
                ? CircleX
                : CircleHelp;
          return (
            <article key={r.company} className="rounded-md border p-4">
              <div className="flex flex-wrap items-center gap-2">
                {/* Labelled, not aria-hidden: for some cards the icon is the only
                    place the verdict is stated. */}
                <Icon
                  role="img"
                  aria-label={
                    VERDICT[
                      r.may2027_eligible === true
                        ? "yes"
                        : r.may2027_eligible === false
                          ? "no"
                          : "unknown"
                    ]
                  }
                  className={
                    r.may2027_eligible === true
                      ? "text-success size-4"
                      : "text-muted-foreground size-4"
                  }
                />
                <h2 className="text-sm font-medium">{r.company}</h2>
                {/* The program type and the confidence as one quiet line, not
                    two pills on every card (2026-11-25). */}
                <span className="text-muted-foreground text-sm">
                  {[programLabel(r.role_type), `${sentence(r.confidence)} confidence`]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {/* Your status for this programme (2026-12-01), so an
                    application here shows on Pipeline like any role. Not on
                    a company with no design programme: nothing to apply to. */}
                {hasProgram(r.role_type) ? (
                  <StatusSelect id={newGradStatusId(r, jobIdByUrl)} className="ml-auto" />
                ) : null}
              </div>

              <p className="mt-2 max-w-prose text-sm">{calm(r.finding)}</p>

              {r.eligibility_text ? (
                <blockquote className="text-muted-foreground mt-3 max-w-prose border-l-2 pl-3 text-sm">
                  {r.eligibility_text}
                </blockquote>
              ) : null}

              <dl className="mt-3 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[8rem_1fr]">
                <dt className="text-muted-foreground">Evidence</dt>
                <dd>{r.evidence}</dd>
                <dt className="text-muted-foreground">Why it matters</dt>
                <dd>{r.why_it_matters}</dd>
                {r.benchmark_req ? (
                  <>
                    <dt className="text-muted-foreground">Benchmark req</dt>
                    <dd>{r.benchmark_req}</dd>
                  </>
                ) : null}
              </dl>

              {r.source_url ? (
                <a
                  href={r.source_url}
                  target="_blank"
                  rel="noopener"
                  className="text-muted-foreground hover:text-foreground mt-3 inline-block text-xs underline underline-offset-4"
                >
                  Source
                </a>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
