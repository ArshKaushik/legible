import { CircleHelp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PriorityCell } from "@/components/priority";
import { StatusBadge } from "@/components/status-badge";
import { compRange, postedLabel } from "@/lib/normalize";
import {
  liveLabel,
  platformLabel,
  seniorityLabel,
  workplaceLabel,
  yearsLabel,
} from "@/lib/labels";
import { statusLabel, UNTOUCHED_LABEL } from "@/lib/statuses";
import { cn } from "@/lib/utils";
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
  const label = job.status ? statusLabel(job.status) : UNTOUCHED_LABEL;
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
  // Two lines, then clamped, with the full name on hover: a company is how a
  // row is identified, so it wraps rather than truncating at one line.
  if (!job.url)
    return (
      <span className="line-clamp-2 whitespace-normal" title={job.co}>
        {job.co}
      </span>
    );
  return (
    <a
      href={job.url}
      target="_blank"
      rel="noopener"
      className="line-clamp-2 whitespace-normal underline-offset-2 hover:underline"
      title={job.co}
    >
      {job.co}
    </a>
  );
}

/* ─ Role ────────────────────────────────────────────────────────────────── */

export function RoleValue({ job }: { job: JobWithStatus }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="line-clamp-2 whitespace-normal" title={job.t}>
        {job.t}
      </span>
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
 * the TITLE claims — they disagreed on 197 of 841 rows once "unspecified"
 * titles are excluded, and this cell used to add a muted "titled {tsen}"
 * second line whenever they did. Removed: the Role column already shows the
 * literal job title a few cells over, so a claim like "titled senior"
 * restated the same word already visible in the row — redundant, not new
 * information, once you're looking at the actual rendered board rather than
 * the two fields in isolation. (The underlying mismatch is still real and
 * still the assessment's own finding; it's just not a second line here.)
 *
 * Years now always renders on its own second line rather than inline next
 * to `sen` — matching the Location cell's own convention (`loc` then a
 * muted `workplace` line below it) instead of being the one two-line cell
 * that put its second fact beside the first instead of under it.
 */
export function SeniorityValue({ job }: { job: JobWithStatus }) {
  return (
    <span className="flex min-w-0 flex-col leading-tight">
      <span>{seniorityLabel(job.sen) ?? "—"}</span>
      {job.yoe != null ? (
        <span className="text-muted-foreground text-xs tabular-nums">{yearsLabel(job.yoe)}</span>
      ) : null}
    </span>
  );
}

/* ─ Location ────────────────────────────────────────────────────────────── */

export function LocationValue({ job }: { job: JobWithStatus }) {
  const workplace = workplaceLabel(job.workplace);
  // A location of "Remote" already says it; a second "Remote" line under it
  // is noise (it hid as "remote" until the labels were capitalised).
  const repeats = !!workplace && job.loc?.trim().toLowerCase() === workplace.toLowerCase();
  return (
    <span className="flex min-w-0 flex-col leading-tight">
      <span className="truncate" title={job.loc ?? undefined}>
        {job.loc || "—"}
      </span>
      {workplace && !repeats ? (
        <span className="text-muted-foreground text-xs">
          {workplace}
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
      {label ?? <span className="text-muted-foreground">Not stated</span>}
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
  high: "text-foreground font-medium",
};

export function PlatformValue({ job }: { job: JobWithStatus }) {
  return <span className={FRICTION_CLASS[job.fric]}>{platformLabel(job.plat)}</span>;
}

/* ─ Posted ──────────────────────────────────────────────────────────────── */

export function PostedValue({ job }: { job: JobWithStatus }) {
  return <span className="text-muted-foreground text-xs tabular-nums">{postedLabel(job)}</span>;
}

/* ─ Fit ─────────────────────────────────────────────────────────────────── */

/**
 * Presence, not hue — the same move `FRICTION_CLASS` above already makes,
 * and the one `priority.tsx`'s own doc comment argues for at length: a
 * green-to-red gradient was considered and rejected, because red and green
 * are each already reserved for exactly one meaning elsewhere in this
 * system (`--destructive` for `rejected`, `--success` for `offer`), and a
 * multi-hue ramp on a SEQUENTIAL, ordered value (0-100, not a polarity) is
 * the specific anti-pattern this project's own colour methodology warns
 * against — on top of being one of the worse patterns for colourblind
 * readers. `60` is not an arbitrary cut — it's the app's own default
 * `fit>=60` filter threshold, so "solid" here means "would clear the
 * default filter," not a made-up boundary.
 */
export function fitClass(fit: number): string {
  if (fit >= 80) return "text-foreground font-medium";
  if (fit >= 60) return "text-foreground";
  if (fit >= 40) return "text-muted-foreground";
  return "text-muted-foreground/70";
}

/**
 * A 3px meter under the number was measured and found to add little at this
 * size (per direct product feedback, looking at the rendered table) — the
 * number is the value; `fitClass` now carries the "how good" signal via
 * weight/opacity on the number itself instead of a second, tiny bar.
 */
export function FitValue({ job }: { job: JobWithStatus }) {
  const pct = Math.max(0, Math.min(100, Math.round(job.fit)));
  return <span className={cn("tabular-nums", fitClass(pct))}>{pct}</span>;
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
    return <span className="text-muted-foreground line-through">{liveLabel("closed")}</span>;
  }
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex" />}>
        <CircleHelp className="text-muted-foreground size-3.5" aria-label="Unverified" />
      </TooltipTrigger>
      <TooltipContent>Live status unverified</TooltipContent>
    </Tooltip>
  );
}
