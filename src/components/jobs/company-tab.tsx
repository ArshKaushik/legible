import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { JobWithStatus } from "@/lib/columns";
import type { Company } from "@/lib/job";
import { roundLabel, teamSize } from "@/lib/labels";
import { Row } from "./dl-row";

/**
 * `companies.json` only has real research on 45 of 304 companies (`tier:
 * "deep"`) — the rest carry `name`/`tier`/`investor`/`what`/`n_roles`/
 * `teamLabel` and nothing else. The panel's job is to make that absence
 * LEGIBLE ("not researched yet") rather than rendering a mostly-empty `<dl>`
 * that reads as a bug.
 */
export function CompanyTab({
  job,
  companies,
  jobs,
}: {
  job: JobWithStatus;
  companies: Company[];
  /** The full board, so "open design roles" can count LIVE rows at this
   *  company — `company.n_roles` (below) counts every role ever harvested
   *  here, live or closed, which is a different, larger number. */
  jobs: JobWithStatus[];
}) {
  const company: Company = companies.find((c) => c.name === job.co) ?? {
    name: job.co,
    tier: "light",
    n_roles: 0,
    teamLabel: null,
  };

  // Everything past `what`/`investor` (hq, founded, founders, contact,
  // funding) only exists on the 45 deep-tier rows — checking for any ONE of
  // them is enough to tell "researched" from "not yet", since `enriched.json`
  // either populates the whole cluster or none of it (`gendata.py:53-57`).
  const researched = Boolean(company.hq || company.founded || company.founders?.length);

  const openRoles = jobs.filter((j) => j.co === job.co && j.live === "live");

  return (
    <div className="flex flex-col gap-4 pt-3 pb-6">
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1.5 text-sm">
        <Row
          label="Company"
          value={
            company.site ? (
              <a
                href={company.site}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-1 underline-offset-2 hover:underline"
              >
                {company.name}
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            ) : (
              company.name
            )
          }
        />
        <Row label="What they build" value={company.what} />
        <Row label="HQ" value={company.hq} />
        <Row label="Founded" value={company.founded} />
        <Row label="Batch/stage" value={company.batch ?? roundLabel(company.funding?.stage)} />
        <Row label="Industry" value={company.industry} />
        <Row label="Team size" value={teamSize(company.teamLabel)} />
        <Row label="Backed by" value={company.investor} />
        {company.funding ? (
          <>
            <Row label="Latest round" value={company.funding.round} />
            <Row label="Raised" value={company.funding.amount} />
            <Row label="Lead investor" value={company.funding.lead} />
            <Row label="Total raised" value={company.funding.total} />
          </>
        ) : null}
      </dl>

      {!researched ? (
        <p className="text-muted-foreground text-sm">
          Not researched yet — this company scored below the top 45 by fit, so only what the job
          payload and the YC directory already knew is shown above.
        </p>
      ) : null}

      {company.contact && (company.contact.email || company.contact.careers) ? (
        <div className="border-border flex flex-col gap-1.5 rounded-md border p-3 text-sm">
          <h3 className="font-medium">Contact</h3>
          {company.contact.email ? (
            <div className="flex items-center gap-2">
              <span>{company.contact.email}</span>
              {company.contact.email_inferred ? (
                <Badge variant="outline">inferred pattern, not verified</Badge>
              ) : null}
            </div>
          ) : null}
          {company.contact.careers ? (
            <a
              href={company.contact.careers}
              target="_blank"
              rel="noopener"
              className="inline-flex w-fit items-center gap-1 underline-offset-2 hover:underline"
            >
              Careers page
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          ) : null}
        </div>
      ) : null}

      {company.founders?.length ? (
        <div>
          <h3 className="text-sm font-medium">Founders</h3>
          <div className="mt-1.5 flex flex-col gap-2">
            {company.founders.map((f) => (
              <Card key={f.name} size="sm">
                <CardHeader>
                  <CardTitle>{f.name}</CardTitle>
                  {f.title ? <CardDescription>{f.title}</CardDescription> : null}
                </CardHeader>
                {f.linkedin || f.x ? (
                  <CardContent className="flex gap-3 text-xs">
                    {/* Never fabricated: a null link renders no anchor at
                        all, not a dead or guessed one. */}
                    {f.linkedin ? (
                      <a href={f.linkedin} target="_blank" rel="noopener" className="underline-offset-2 hover:underline">
                        LinkedIn
                      </a>
                    ) : null}
                    {f.x ? (
                      <a href={f.x} target="_blank" rel="noopener" className="underline-offset-2 hover:underline">
                        X
                      </a>
                    ) : null}
                  </CardContent>
                ) : null}
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      <div>
        <h3 className="text-sm font-medium">
          Open design roles{openRoles.length ? ` (${openRoles.length})` : ""}
        </h3>
        {openRoles.length ? (
          <ul className="mt-1.5 flex flex-col gap-1 text-sm">
            {openRoles.map((r) => (
              <li key={r.id} className="text-muted-foreground">
                {r.t}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground mt-1.5 text-sm">None currently live.</p>
        )}
      </div>
    </div>
  );
}
