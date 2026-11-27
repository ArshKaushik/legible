import type { Funded, JobRow } from "./job";
import { shortDate, stalenessLabel } from "./labels";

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
 * `"27d · aging"` — the single Posted/Deadline column's text.
 *
 * Originally two columns, merged during 3c: `dl` (a real stated deadline) is
 * non-null on 0 of the current 841 rows (1 of 860 at the plan's original
 * measurement), so a separate Deadline column showed nothing but the exact
 * same staleness word Posted already carried — confirmed by looking at the
 * rendered table, not by reasoning about it. The master plan's own
 * "judgement calls, flagged rather than decided" section called this exact
 * redundancy out and suggested this merge; it was left for a real decision
 * rather than auto-applied.
 *
 * `dl`, on the rare/future row that has one, still wins and is labelled
 * explicitly — a real stated deadline is a stronger, more actionable signal
 * than "62d old, stale", and merging the columns must not silently drop it
 * if the harvest ever produces one again.
 */
function sentenceCase(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}

/**
 * The Posted cell's two lines (2026-11-26): days on top, and underneath
 * whichever note applies: a closed or unverified posting, a stated
 * deadline, or the staleness band. Stacked like Seniority and Location
 * instead of joined with " · ".
 */
export function postedParts(
  job: Pick<JobRow, "days" | "stale" | "dl"> & { live?: JobRow["live"] }
): { days: string; note: string | null } {
  const days = job.days == null ? "—" : `${job.days}d`;
  if (job.live === "closed" || job.live === "unverified") return { days, note: job.live };
  if (job.days == null) return { days, note: null };
  if (job.dl) return { days, note: `due ${shortDate(job.dl)}` };
  return { days, note: job.stale ? stalenessLabel(job.stale) : null };
}

export function postedLabel(
  job: Pick<JobRow, "days" | "stale" | "dl"> & { live?: JobRow["live"] }
): string {
  // A closed or unverified posting says so here, in place of its staleness:
  // the separate Live column was removed (2026-11-26) because the default
  // Posting filter hid every row it had anything to say about.
  if (job.live === "closed" || job.live === "unverified") {
    const state = job.live;
    return job.days == null ? sentenceCase(state) : `${job.days}d · ${state}`;
  }
  if (job.days == null) return "—";
  // "due Dec 1", not the ISO date: a date in a cell is never truncated.
  if (job.dl) return `${job.days}d · due ${shortDate(job.dl)}`;
  return job.stale ? `${job.days}d · ${stalenessLabel(job.stale)}` : `${job.days}d`;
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
