import { ExternalLink } from "lucide-react";
import { PriorityCell } from "@/components/priority";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { archetypeLabel } from "@/lib/archetypes";
import type { JobWithStatus } from "@/lib/columns";
import type { Fit } from "@/lib/job";
import { compRange } from "@/lib/normalize";
import { statusLabel } from "@/lib/statuses";
import type { JobDetailState } from "@/lib/use-job-detail";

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

const CODE_LABEL: Record<string, string> = {
  none: "no code expectation",
  "reads-code": "reads code",
  prototypes: "prototypes in code",
  "ships-production": "ships production code",
};

const SPONSORSHIP_LABEL: Record<string, string> = {
  unstated: "not stated",
  "explicit-yes": "yes",
  "explicit-no": "no",
};

/**
 * `score.py`'s own comments name each key's point cap (role_family 30,
 * archetype 12, seniority 17, comp 12, ai_facing 12, code 8, sponsorship 8,
 * stage 3) — this is display order only, not those caps, since the caps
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
};

function familyLabel(fam: string): string {
  return fam ? fam.replace(/-/g, " ") : "—";
}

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
  return job.stale ? `${date} · ${job.days}d, ${job.stale}` : `${date} · ${job.days}d`;
}

/** `dl` (a real stated deadline) is non-null on 0 of 841 rows today — this
 *  row is written to be correct if that ever changes, not to be seen. */
function deadlineRowValue(job: JobWithStatus): string | null {
  if (!job.dl) return null;
  return job.dlk ? `${job.dl} (${job.dlk})` : job.dl;
}

/** Skips the row entirely when `value` is null, undefined, or `""` — a
 *  dense 19-row list is worse off restating "unstated" 19 times a row than
 *  it is just not showing the row, unlike the table's cells, which show an
 *  explicit "unstated" because a whole column disappearing reads as broken. */
function Row({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </>
  );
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
      {/* `score.py` caps the total at 100 (`min(100, tot)`), so on 116 of
          841 rows the components sum to MORE than the displayed fit — the
          raw sum is shown alongside the cap rather than silently disagreeing
          with the number above it. */}
      <p className="text-muted-foreground mt-1.5 text-xs">
        {rawSum === job.fit
          ? `Sums to ${job.fit}.`
          : `Sums to ${rawSum}, capped at ${job.fit} — score maxes at 100.`}
      </p>
      <p className="text-muted-foreground mt-1 text-xs">
        Fit is a sorting aid, not a verdict.
      </p>
    </div>
  );
}

export function RoleTab({ job, detail }: { job: JobWithStatus; detail: JobDetailState }) {
  const statusText = job.status ? statusLabel(job.status) : "untouched";
  return (
    <div className="flex flex-col gap-4 pt-3 pb-6">
      <div className="flex items-center justify-between gap-3">
        {job.url ? (
          <a
            href={job.url}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-1 text-sm underline-offset-2 hover:underline"
          >
            Open posting
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : (
          <span className="text-muted-foreground text-sm">No posting link on file</span>
        )}
        {/* The status Select itself lands in 9b — this slot is left for it
            rather than built as a second, throwaway control here. */}
        <span className="text-muted-foreground text-xs">status control: phase 9b</span>
      </div>

      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1.5 text-sm">
        <Row label="Priority" value={<PriorityCell pri={job.pri} />} />
        <Row label="Fit" value={job.fit} />
        <Row label="Compensation" value={compRange(job)} />
        <Row label="Seniority" value={job.sen || null} />
        <Row label="Years" value={job.yoe != null ? `${job.yoe}y+` : null} />
        <Row label="Location" value={job.loc} />
        <Row label="Workplace" value={job.workplace} />
        <Row label="Stated start" value={job.startx ?? job.start} />
        <Row label="Role family" value={familyLabel(job.fam)} />
        <Row label="Archetype" value={archetypeLabel(job.arch)} />
        <Row label="Code expectation" value={CODE_LABEL[job.code] ?? job.code} />
        <Row label="Designs AI surfaces" value={job.ai} />
        <Row label="AI tooling" value={job.aitool} />
        <Row label="Sponsorship" value={SPONSORSHIP_LABEL[job.spons] ?? job.spons} />
        <Row label="Platform" value={job.plat} />
        <Row label="Friction" value={job.fric} />
        <Row label="Posted" value={postedRowValue(job)} />
        <Row label="Deadline" value={deadlineRowValue(job)} />
        <Row
          label="Status"
          value={job.alsocorpus ? `${statusText} · from your 49-JD corpus` : statusText}
        />
      </dl>

      <FitBreakdown job={job} />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="role-notes">Notes</Label>
        <Textarea id="role-notes" disabled placeholder="Notes wiring lands in phase 9b." />
      </div>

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
