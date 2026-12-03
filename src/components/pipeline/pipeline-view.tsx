"use client";

import Link from "next/link";
import { ListChecks } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import {
  CompValue,
  CompanyValue,
  LocationValue,
  PostedValue,
  PriorityValue,
  RoleValue,
} from "@/components/jobs/cells";
import type { JobWithStatus } from "@/lib/columns";
import type { JobRow } from "@/lib/job";
import { plural } from "@/lib/labels";
import { isNewGradId } from "@/lib/newgrad";
import { mergeStatus } from "@/lib/status-merge";
import { STATUSES, type JobStatus } from "@/lib/statuses";
import { useStatus, useStatusMap } from "@/lib/use-status-store";

/**
 * The same 841 rows, grouped by the status you set — the view that answers
 * "what do I owe anyone today".
 *
 * Groups are in `STATUSES` order, which is PIPELINE order (save-later →
 * interested → reach-out → applied → screening → onsite → offer → rejected
 * → dropped), not alphabetical. Alphabetical would put "applied" before
 * "interested" and read as noise; in pipeline order the page is a funnel.
 *
 * **No status column on the rows.** The group header already carries the
 * full `StatusBadge` and the count, so repeating the glyph on every row
 * would be the third copy of the same fact (see the Seniority and detail-
 * panel trims, #98 and #106). That reclaims a column for the applied date
 * and the note, which are what this view is actually for.
 *
 * Untouched roles never appear: a record only exists once you have touched
 * the role, so `mergeStatus` + a `status !== null` filter is the whole
 * membership rule.
 */
export function PipelineView({ jobs }: { jobs: JobRow[] }) {
  const statusMap = useStatusMap();
  const tracked = mergeStatus(jobs, statusMap).filter((row) => row.status !== null);

  if (tracked.length === 0) {
    return (
      <Empty className="min-h-[60vh] border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ListChecks />
          </EmptyMedia>
          <EmptyTitle>Nothing tracked yet</EmptyTitle>
          {/* text-sm: full sentences are at least 14px (DESIGN.md › Typography);
              the stock description is 12px. */}
          <EmptyDescription className="text-sm/relaxed">
            Set a status on a role and it appears here, grouped by where it is in the
            pipeline. Statuses live in <code>database/state.json</code>, so they are the
            same in every browser on this machine.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {/* A link styled as a button, not a Button rendering a link: Base UI's
              Button warns when it renders a non-<button>, and silencing that
              with `nativeButton={false}` gives the link role="button", so it
              would be announced as a button (bug #203). */}
          <Link href="/jobs" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Open the board
          </Link>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {STATUSES.map(({ v }) => {
        const rows = tracked.filter((row) => row.status === v);
        // A group with nothing in it is not information. Rendering an empty
        // "Offer 0" heading would imply the funnel has a stage you have
        // simply not reached, which is a different claim from "nothing here".
        if (rows.length === 0) return null;
        // No `label` prop: `StatusBadge` reads it from `statuses.ts` itself,
        // so passing it would be a second copy of the same string.
        return <Group key={v} status={v} rows={rows} />;
      })}
    </div>
  );
}

function Group({ status, rows }: { status: JobStatus; rows: JobWithStatus[] }) {
  return (
    <section aria-labelledby={`group-${status}`}>
      <div className="mb-2 flex items-baseline gap-2">
        <h2 id={`group-${status}`} className="flex items-center gap-2 text-sm font-medium">
          <StatusBadge status={status} />
        </h2>
        <span className="text-muted-foreground text-xs tabular-nums">
          {plural(rows.length, "role", "roles")}
        </span>
      </div>
      <div className="overflow-hidden rounded-md border">
        {/* `table-fixed` so every group's columns line up down the page.
            Each group is its own <table>, so with auto layout each one sized
            its columns from its OWN rows and the page read as ragged —
            visible immediately in a screenshot, invisible to any assertion
            about content. The explicit widths on the headers below only mean
            anything under fixed layout. */}
        <Table className="table-fixed">
          <TableHeader>
            {/* Fixed widths sum to 472px without Location and Note, so Role
                keeps ~280px even at 1024px. They summed wider than the
                available space before, and under `table-fixed` that squeezed
                Role to roughly a badge's width — the visual sweep caught it
                as content overflowing a 24px cell. Location and Note both
                wait for `xl`: they are the two widest and the two least
                needed to recognise a row. */}
            <TableRow>
              <TableHead className="w-10 text-right">P</TableHead>
              <TableHead className="w-36">Company</TableHead>
              <TableHead>Role</TableHead>
              <TableHead className="hidden w-40 xl:table-cell">Location</TableHead>
              <TableHead className="w-28 text-right">Comp</TableHead>
              <TableHead className="w-24">Applied</TableHead>
              <TableHead className="w-20 text-right">Posted</TableHead>
              <TableHead className="hidden w-64 xl:table-cell">Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((job) => (
              <Row key={job.id} job={job} />
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}

/**
 * Applied date and note come from the RECORD, not the row — they are user
 * state, and `useStatus` is the one reader for it. Reading them per row
 * rather than threading them through `mergeStatus` keeps that projection
 * about status alone.
 */
function Row({ job }: { job: JobWithStatus }) {
  const record = useStatus(job.id);
  return (
    <TableRow>
      <TableCell className="text-right">
        {/* A New Grad 2027 card is research, not a scored posting: no priority. */}
        {isNewGradId(job.id) ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <PriorityValue job={job} />
        )}
      </TableCell>
      <TableCell className="truncate font-medium">
        <CompanyValue job={job} />
      </TableCell>
      <TableCell className="truncate">
        <RoleValue job={job} />
      </TableCell>
      <TableCell className="hidden truncate xl:table-cell">
        <LocationValue job={job} />
      </TableCell>
      <TableCell className="text-right tabular-nums">
        <CompValue job={job} />
      </TableCell>
      <TableCell className="text-muted-foreground text-xs tabular-nums">
        {record?.applied ?? "—"}
      </TableCell>
      <TableCell className="text-right">
        <PostedValue job={job} />
      </TableCell>
      <TableCell className="text-muted-foreground hidden max-w-64 truncate text-xs xl:table-cell">
        {record?.note ?? ""}
      </TableCell>
    </TableRow>
  );
}
