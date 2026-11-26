/**
 * Single source of truth for application status. Ported verbatim from
 * analysis/jobs.html:1091-1101, where it already drove the picker, the
 * pipeline grouping and the chip styling from one list — keep that property.
 */
export const STATUSES = [
  { v: "save-later", label: "save for later", open: false },
  { v: "interested", label: "interested", open: true },
  { v: "reach-out", label: "reach out for a referral", open: true },
  { v: "applied", label: "applied", open: false },
  { v: "screening", label: "screening", open: false },
  { v: "onsite", label: "onsite", open: false },
  { v: "offer", label: "offer", open: false },
  { v: "rejected", label: "rejected", open: false },
  { v: "dropped", label: "dropped", open: false },
] as const;

export type JobStatus = (typeof STATUSES)[number]["v"];

export const STATUS_VALUES = STATUSES.map((s) => s.v) as readonly JobStatus[];

/**
 * The status as a standalone label ("Save for later"), sentence case. The
 * raw `label` stays lower case because it is also read mid-sentence: the
 * "Hide actioned" tooltip lists `HIDDEN_BY_ACTIONED` inside a sentence.
 */
export function statusLabel(v: string | null | undefined): string {
  const label = STATUSES.find((s) => s.v === v)?.label ?? v;
  return label ? label[0].toUpperCase() + label.slice(1) : "—";
}

/** The label for a job nobody has given a status yet. */
export const UNTOUCHED_LABEL = "Untouched";

/**
 * "Open" means this role still needs something from you. Untouched counts as
 * open. Note `save-later` is deliberately NOT open: parking something is a
 * decision you made about it, so `hide actioned` should get it out of the way.
 */
export function statusIsOpen(v: string | null | undefined): boolean {
  if (!v) return true;
  return STATUSES.find((s) => s.v === v)?.open ?? true;
}

/**
 * Sort key for the Status column. jobs.html had `status` in its column list
 * but no branch in sortKey(), so sorting it compared "" forever and was a
 * silent no-op. Alphabetising the slugs would be no better
 * (applied < dropped < interested < offer), so sort by pipeline position and
 * put untouched last.
 */
export function statusRank(v: string | null | undefined): number {
  if (!v) return STATUSES.length;
  const i = STATUSES.findIndex((s) => s.v === v);
  return i === -1 ? STATUSES.length : i;
}

/** What `hide actioned` hides, and what it keeps. Shown in the tooltip. */
export const HIDDEN_BY_ACTIONED = STATUSES.filter((s) => !s.open).map((s) => s.label);
export const KEPT_BY_ACTIONED = ["untouched", ...STATUSES.filter((s) => s.open).map((s) => s.label)];
