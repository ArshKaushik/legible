import { CircleHelp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PriorityCell } from "@/components/priority";
import { StatusBadge } from "@/components/status-badge";
import { compRange, deadlineLabel, postedLabel } from "@/lib/normalize";
import { statusLabel } from "@/lib/statuses";
import type { JobWithStatus } from "@/lib/columns";

/**
 * The twelve cell renderers, composed from stock shadcn primitives and the
 * two local ones built in phase 0. No table, no sorting, no filtering here —
 * just "given one row, render one cell" for each of the 12 columns, so each
 * can be judged on its own before it is wired into anything interactive.
 *
 * Every cell takes the full row so it can read whatever it needs, rather than
 * one pre-plucked field — a cell reading `job.co` and one reading `job.lo`
 * both take `job: JobWithStatus`, which is what keeps them each a one-line
 * call site in the eventual table shell.
 */

/* ─ Priority ────────────────────────────────────────────────────────────── */

export function PriorityValue({ job }: { job: JobWithStatus }) {
  return <PriorityCell pri={job.pri} />;
}

/* ─ Status ──────────────────────────────────────────────────────────────── */

/**
 * Icon-only in the table — `showLabel={false}` already renders `aria-label`
 * and an `sr-only` label, so a screen reader has the name without this
 * Tooltip. This is for a SIGHTED user hovering ten unlabelled glyphs: full
 * labels appear in the picker and the detail sheet, but 860 rows of ten
 * word-labels at 10px is 90-140px of ragged text per row.
 */
export function StatusValue({ job }: { job: JobWithStatus }) {
  const label = job.status ? statusLabel(job.status) : "untouched";
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <StatusBadge status={job.status ?? null} showLabel={false} />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/* ─ Company ─────────────────────────────────────────────────────────────── */

/**
 * Plain text unless a URL exists. `url` is null for a small number of
 * corpus-archive rows (screenshotted, never a live posting), and those must
 * not render as a dead link.
 */
export function CompanyValue({ job }: { job: JobWithStatus }) {
  if (!job.url) return <span className="truncate">{job.co}</span>;
  return (
    <a
      href={job.url}
      target="_blank"
      rel="noopener"
      className="truncate underline-offset-2 hover:underline"
    >
      {job.co}
    </a>
  );
}

/* ─ Role ────────────────────────────────────────────────────────────────── */

export function RoleValue({ job }: { job: JobWithStatus }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="truncate">{job.t}</span>
      {job.ai === "yes" ? (
        <Badge variant="ghost" className="shrink-0 text-[0.625rem]">
          AI
        </Badge>
      ) : null}
    </span>
  );
}

/* ─ Seniority ───────────────────────────────────────────────────────────── */

/**
 * `sen` is the DERIVED seniority (from the JD's actual asks); `tsen` is what
 * the TITLE claims. They disagree on 419 of 841 rows, but most of that is
 * `tsen: "unspecified"` — the title simply says nothing, which is not a
 * mismatch worth a callout. Restricting to `tsen !== "unspecified"` narrows
 * it to 197 rows where the title makes a claim and the JD contradicts it —
 * 91 of those are exactly the assessment's finding: titled senior, asks for
 * a mid-level 3-5 years. That one muted line is what makes that finding
 * visible on the board itself rather than staying a fact in a markdown file.
 */
export function SeniorityValue({ job }: { job: JobWithStatus }) {
  const mismatch = job.tsen !== "unspecified" && job.tsen !== job.sen;
  return (
    <span className="flex min-w-0 flex-col leading-tight">
      <span className="flex items-center gap-1.5">
        <span>{job.sen || "—"}</span>
        {job.yoe != null ? (
          <span className="text-muted-foreground text-xs tabular-nums">{job.yoe}y+</span>
        ) : null}
      </span>
      {mismatch ? (
        <span className="text-muted-foreground truncate text-xs">titled {job.tsen}</span>
      ) : null}
    </span>
  );
}

/* ─ Location ────────────────────────────────────────────────────────────── */

const WORKPLACE_LABEL: Record<NonNullable<JobWithStatus["workplace"]>, string> = {
  remote: "remote",
  hybrid: "hybrid",
  onsite: "onsite",
};

export function LocationValue({ job }: { job: JobWithStatus }) {
  return (
    <span className="flex min-w-0 flex-col leading-tight">
      <span className="truncate">{job.loc || "—"}</span>
      {job.workplace ? (
        <span className="text-muted-foreground text-xs">
          {WORKPLACE_LABEL[job.workplace]}
        </span>
      ) : null}
    </span>
  );
}

/* ─ Comp ────────────────────────────────────────────────────────────────── */

export function CompValue({ job }: { job: JobWithStatus }) {
  const label = compRange(job);
  return (
    <span className="tabular-nums">
      {label ?? <span className="text-muted-foreground">unstated</span>}
    </span>
  );
}

/* ─ Platform ────────────────────────────────────────────────────────────── */

/**
 * Friction is TEXT WEIGHT, not a third chip column. It changes behaviour at
 * one threshold — worth the trip or not — so it needs one emphasis step, not
 * a colour vocabulary that would compete with Status and Priority for the
 * reader's attention.
 */
const FRICTION_CLASS: Record<JobWithStatus["fric"], string> = {
  low: "text-muted-foreground",
  medium: "text-foreground",
  high: "text-foreground font-semibold",
};

export function PlatformValue({ job }: { job: JobWithStatus }) {
  return <span className={FRICTION_CLASS[job.fric]}>{job.plat}</span>;
}

/* ─ Posted ──────────────────────────────────────────────────────────────── */

export function PostedValue({ job }: { job: JobWithStatus }) {
  return <span className="text-muted-foreground text-xs tabular-nums">{postedLabel(job)}</span>;
}

/* ─ Deadline ────────────────────────────────────────────────────────────── */

export function DeadlineValue({ job }: { job: JobWithStatus }) {
  return <span className="text-muted-foreground text-xs">{deadlineLabel(job)}</span>;
}

/* ─ Fit ─────────────────────────────────────────────────────────────────── */

/**
 * Number plus a 3px meter, both driven by the same `fit` percentage — never
 * re-derived, since Fit is exactly the kind of figure a display-only re-round
 * could quietly contradict.
 *
 * `bg-primary` on a `bg-muted` track, not a `--chart-*` token: chart tokens
 * are reserved for actual charts (`chartColor` is a separate knob from the
 * theme, and repainting one must never repaint the other), and this is a
 * per-row magnitude bar embedded in a UI control, not a chart.
 */
export function FitValue({ job }: { job: JobWithStatus }) {
  const pct = Math.max(0, Math.min(100, Math.round(job.fit)));
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="tabular-nums">{pct}</span>
      <span className="bg-muted h-[3px] w-full overflow-hidden rounded-full" aria-hidden>
        <span className="bg-primary block h-full rounded-full" style={{ width: `${pct}%` }} />
      </span>
    </span>
  );
}

/* ─ Live ────────────────────────────────────────────────────────────────── */

/**
 * `live` renders NOTHING — it is ~98% of rows (825 of 841), and not drawing
 * the majority case is the single biggest available noise reduction. Only
 * the two exceptions get a treatment.
 */
export function LiveValue({ job }: { job: JobWithStatus }) {
  if (job.live === "live") return null;
  if (job.live === "closed") {
    return <span className="text-muted-foreground line-through">closed</span>;
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <CircleHelp className="text-muted-foreground size-3.5" aria-label="unverified" />
      </TooltipTrigger>
      <TooltipContent>Live status unverified</TooltipContent>
    </Tooltip>
  );
}
