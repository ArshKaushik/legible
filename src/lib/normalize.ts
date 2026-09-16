import type { Funded, JobRow } from "./job";

/**
 * Display formatting only. The real normalisation already happened in
 * `scripts/import_harvest.py` — `postedISO` is a real ISO date (11 epoch-ms
 * rows fixed at import) and `workplace` is one of 4 values (12 raw spellings
 * collapsed at import). Nothing here re-derives a fact from raw fields;
 * everything here turns an already-clean value into text.
 */

/**
 * `$180K–$280K`, `$180K+`, or `null` when neither bound is known.
 *
 * Ported verbatim from `analysis/jobs.html:1082-1083` (`money()` / `comp()`),
 * which is the formatting the prototype's Comp column and its sort both
 * already relied on — there is no reason to invent a different one.
 */
export function compRange(job: Pick<JobRow, "lo" | "hi">): string | null {
  const money = (v: number | null | undefined) =>
    v ? `$${Math.round(v / 1000)}K` : null;
  if (job.lo && job.hi) return `${money(job.lo)}–${money(job.hi)}`;
  if (job.lo) return `${money(job.lo)}+`;
  return null;
}

/**
 * The Deadline column's text.
 *
 * `dl` is a real deadline and wins when present, but it is non-null on 0 of
 * the current 841 rows (1 of 860 at the plan's original measurement — the
 * field has since gone empty entirely). `stale` is what actually renders for
 * nearly every row, so the fallback path is not a rare case, it is the
 * default one.
 */
export function deadlineLabel(job: Pick<JobRow, "dl" | "stale">): string {
  if (job.dl) return job.dl;
  return job.stale ?? "—";
}

/**
 * `"27d · aging"` — days open plus the staleness band in one string.
 *
 * The original plan flagged the Posted and Deadline columns as 99.9% the same
 * number twice (`dl` non-null on ~0 rows, both columns otherwise derived from
 * `days`), and both were `.hide-sm` so mobile lost both. This does not merge
 * the columns — that is a phase-3c/11b layout decision — but it does stop
 * Posted from being a bare, unlabelled integer.
 */
export function postedLabel(job: Pick<JobRow, "days" | "stale">): string {
  if (job.days == null) return "—";
  return job.stale ? `${job.days}d · ${job.stale}` : `${job.days}d`;
}

/**
 * `Funded.team_size` is a raw, sometimes-null string from the funding
 * scrape — distinct from `Company.teamLabel`, which `import_harvest.py`
 * already computes and ships pre-formatted. This is the one place a raw
 * team-size string still needs display handling.
 */
export function teamLabel(row: Pick<Funded, "team_size">): string {
  return row.team_size ?? "team size unknown";
}
