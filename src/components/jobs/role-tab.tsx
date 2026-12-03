import { ExternalLink } from "lucide-react";
import { PriorityCell } from "@/components/priority";
import { Skeleton } from "@/components/ui/skeleton";
import { archetypeLabel } from "@/lib/archetypes";
import type { JobWithStatus } from "@/lib/columns";
import type { Fit } from "@/lib/job";
import {
  codeLabel,
  familyLabel,
  levelLabel,
  platformLabel,
  seniorityLabel,
  sponsorshipLabel,
  longDate,
  stalenessLabel,
  workplaceLabel,
  yearsLabel,
  yesNoLabel,
} from "@/lib/labels";
import { compRange } from "@/lib/normalize";
import { cn } from "@/lib/utils";
import type { JobDetailState } from "@/lib/use-job-detail";
import { fitClass } from "./cells";
import { Row } from "./dl-row";
import { NotesField } from "./notes-field";

/**
 * The 19-row audit view: everything the scoring pipeline knows about one
 * requisition, not just what the table's 11 columns had room for. Reads
 * `job: JobWithStatus` directly rather than waiting on the async fetch for
 * all of it — `jobs.json` already ships `fitc`/`pric`/`start`/`startx` on
 * every row (verified: `getJobs()` returns the harvest file's `JobRow[]`
 * unmodified), so only `desc` is genuinely lazy. Reading the rest off
 * `job` means the whole `<dl>` and the fit breakdown render instantly on
 * open; only the description text below them waits on `detail`.
 */

/**
 * `score.py`'s own comments name each key's point cap (role_family 30,
 * archetype 12, seniority 17, comp 12, ai_facing 12, code 8, sponsorship 8,
 * stage 3, location 5; the sum is scaled from 107 to 100 since 2026-12-01)
 * — this is display order only, not those caps, since the caps
 * vary per row's own category and aren't worth re-deriving here.
 */
const FITC_ORDER: (keyof Fit)[] = [
  "role_family",
  "archetype",
  "seniority",
  "comp",
  "ai_facing",
  "code",
  "sponsorship",
  "stage",
  "location",
];

// " fit" suffixed throughout — the `<dl>` above already uses the bare form
// of most of these names for the raw field, and text like "Compensation"
// appearing twice with two different meanings (a range vs. a point score)
// on one screen is a real ambiguity, not just a duplicate-query annoyance
// in the tests that caught it.
const FITC_LABEL: Record<string, string> = {
  role_family: "Role family fit",
  archetype: "Archetype fit",
  seniority: "Seniority fit",
  comp: "Compensation fit",
  ai_facing: "AI-facing fit",
  code: "Code fit",
  sponsorship: "Sponsorship fit",
  stage: "Company stage fit",
  location: "Location fit",
};

/**
 * `postedISO` is a real date string (`import_harvest.py` already fixed the
 * 11 epoch-ms rows the prototype printed as `1786723394`) — this is the one
 * place that date gets shown literally, rather than folded into the
 * relative "27d · aging" phrase the table's Posted column uses. `days`/
 * `stale` are appended as context, not repeated as the whole value.
 *
 * `new Date("2026-07-15")` parses as UTC midnight, and `toLocaleDateString`
 * then renders it in the LOCAL zone — west of UTC that prints "July 14",
 * one day short of what the string says. A probe confirmed this (jsdom
 * inherits the host's real zone, and this ran in `America/New_York`).
 * Splitting the string into y/m/d and building the `Date` from those parts
 * constructs it in local time directly, so there is no UTC leg to shift.
 */
function postedRowValue(job: JobWithStatus): string | null {
  if (!job.postedISO) return null;
  const [y, m, d] = job.postedISO.split("-").map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  if (job.days == null) return date;
  return job.stale
    ? `${date} · ${job.days}d, ${stalenessLabel(job.stale)}`
    : `${date} · ${job.days}d`;
}

/** `dl` (a real stated deadline) is non-null on 0 of 841 rows today — this
 *  row is written to be correct if that ever changes, not to be seen. */
function deadlineRowValue(job: JobWithStatus): string | null {
  if (!job.dl) return null;
  const date = longDate(job.dl);
  if (job.dlk === "stated") return `${date}, stated in the posting`;
  if (job.dlk === "estimated") return `${date}, estimated`;
  return date;
}

/** The raw points can add up to this; the score is scaled to 100. */
export const FIT_RAW_MAX = 107;

export function fitSumNote(rawSum: number, fit: number): string {
  if (rawSum === fit) return `Sums to ${fit}.`;
  if (Math.round((rawSum * 100) / FIT_RAW_MAX) === fit)
    return `${rawSum} of ${FIT_RAW_MAX} points, scaled to ${fit} out of 100.`;
  return `${rawSum} of ${FIT_RAW_MAX} points, held at ${fit} for this kind of role.`;
}

function FitBreakdown({ job }: { job: JobWithStatus }) {
  const rawSum = Object.values(job.fitc).reduce((a, b) => a + b, 0);
  return (
    <div>
      <h3 className="text-sm font-medium">Fit breakdown</h3>
      <ul className="mt-1.5 flex flex-col gap-1 text-sm">
        {FITC_ORDER.filter((k) => job.fitc[k] != null).map((k) => (
          <li key={k} className="flex items-baseline justify-between gap-4">
            <span className="text-muted-foreground">{FITC_LABEL[k] ?? k}</span>
            <span className="tabular-nums">{job.fitc[k]}</span>
          </li>
        ))}
      </ul>
      {/* Since 2026-12-01 `score.py` scales the sum from 107 to 100 (location
          added 5 points; a cap would tie every top role at 100), and still
          holds engineering and brand roles down. Say which, so the line never
          disagrees with the number above it. */}
      <p className="text-muted-foreground mt-1.5 text-xs">{fitSumNote(rawSum, job.fit)}</p>
      <p className="text-muted-foreground mt-1 text-xs">
        Fit is a sorting aid, not a verdict.
      </p>
    </div>
  );
}

export function RoleTab({ job, detail }: { job: JobWithStatus; detail: JobDetailState }) {
  return (
    <div className="flex flex-col gap-4 pt-3 pb-6">
      {/* StatusSelect used to live in this row (9b) — moved to the sheet's
          own header (`role-sheet.tsx`), which does not scroll away with the
          description. See that file's doc comment for why. */}
      {job.url ? (
        <a
          href={job.url}
          target="_blank"
          rel="noopener"
          className="inline-flex w-fit items-center gap-1 text-sm underline-offset-2 hover:underline"
        >
          Open posting
          <ExternalLink className="size-3.5" aria-hidden />
        </a>
      ) : (
        <span className="text-muted-foreground text-sm">No posting link on file</span>
      )}

      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1.5 text-sm">
        <Row label="Priority" value={<PriorityCell pri={job.pri} />} />
        <Row label="Fit" value={<span className={cn("tabular-nums", fitClass(job.fit))}>{job.fit}</span>} />
        <Row label="Compensation" value={compRange(job)} />
        <Row label="Seniority" value={seniorityLabel(job.sen)} />
        <Row label="Years" value={yearsLabel(job.yoe)} />
        <Row label="Location" value={job.loc} />
        <Row label="Workplace" value={workplaceLabel(job.workplace)} />
        <Row label="Stated start" value={job.startx ?? job.start} />
        <Row label="Role family" value={familyLabel(job.fam) ?? "—"} />
        <Row label="Archetype" value={archetypeLabel(job.arch)} />
        <Row label="Code expectation" value={codeLabel(job.code)} />
        <Row label="Designs AI surfaces" value={yesNoLabel(job.ai)} />
        <Row label="AI tooling" value={yesNoLabel(job.aitool)} />
        <Row label="Sponsorship" value={sponsorshipLabel(job.spons)} />
        <Row label="Platform" value={platformLabel(job.plat)} />
        <Row label="Friction" value={levelLabel(job.fric)} />
        <Row label="Posted" value={postedRowValue(job)} />
        <Row label="Deadline" value={deadlineRowValue(job)} />
        {/* No Status row: a real, interactive StatusSelect already sits in
            the sheet's own header (moved there from this tab's own top row —
            see role-sheet.tsx), so restating the same word in the list below
            it is the redundancy the Seniority cell was already trimmed for (#98).
            The corpus provenance was the only OTHER thing that row carried,
            and it is a fact about where the row came from rather than about
            status — so it gets its own row, and skips entirely on the 818
            rows where it is false. */}
        <Row
          label="In your corpus"
          value={job.alsocorpus ? "one of the 49 JDs you screenshotted" : null}
        />
      </dl>

      <FitBreakdown job={job} />

      {/* `key` so switching rows remounts with a fresh draft — see
          `notes-field.tsx` for why that is the seeding mechanism rather than
          an effect that would fight the person typing. */}
      <NotesField key={job.id} id={job.id} />

      {detail.status === "loading" || detail.status === "idle" ? (
        // The description's real measure, not a spinner — a spinner tells
        // you nothing about how much is coming; several lines at reading
        // width does.
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : detail.status === "error" ? (
        <p className="text-destructive text-sm">
          Could not load the description: {detail.message}
        </p>
      ) : (
        // Spec asks for `max-w-[64ch]`; `max-w-prose` (Tailwind's own scale
        // step, 65ch — phase 0's migration already moved every other
        // `max-w-prose` use from a 68ch override to this exact value) is one
        // character off and keeps audit check 27 (no undocumented arbitrary
        // values) meaningful, the same call 8a made for `w-panel`.
        <p className="max-w-prose text-sm whitespace-pre-wrap">
          {detail.detail.desc ?? "No description on file."}
        </p>
      )}
    </div>
  );
}
