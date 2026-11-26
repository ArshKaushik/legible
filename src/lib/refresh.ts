/**
 * The job refresh, as the rail sees it. Shared by the server (which reads
 * database/refresh/status.json, written by scripts/refresh.py) and the
 * client panel that polls /api/refresh. Pure: no fs, no clock reads, so the
 * formatting is unit-testable with a fixed "today".
 */

export type RefreshSummary = {
  total: number;
  added: number;
  gone: number;
  trackedClosed: number;
  newBoards?: number;
  recovered?: number;
  seconds?: number;
};

export type RefreshStatus =
  | { state: "idle" }
  | {
      state: "running";
      step: number;
      steps: number;
      stepLabel: string;
      done: number | null;
      of: number | null;
      detail: string;
      startedAt: string;
    }
  | { state: "done"; finishedAt: string; summary: RefreshSummary }
  | {
      state: "failed";
      finishedAt: string | null;
      error: string;
      restored: boolean;
      interrupted?: boolean;
    };

/** Older than this, the rail calls the harvest stale. */
export const STALE_AFTER_DAYS = 14;

/** Whole days between two ISO dates (YYYY-MM-DD…), never negative. */
export function daysBetween(fromIso: string, todayIso: string): number {
  const a = Date.UTC(+fromIso.slice(0, 4), +fromIso.slice(5, 7) - 1, +fromIso.slice(8, 10));
  const b = Date.UTC(+todayIso.slice(0, 4), +todayIso.slice(5, 7) - 1, +todayIso.slice(8, 10));
  return Math.max(0, Math.round((b - a) / 86_400_000));
}

export function ageLabel(days: number): string {
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "+42 new · 61 gone · 1 tracked job closed" — zero terms are dropped,
 *  except when nothing changed at all. */
export function summaryLine(s: RefreshSummary): string {
  const parts: string[] = [];
  if (s.added) parts.push(`+${s.added} new`);
  if (s.gone) parts.push(`${s.gone} gone`);
  if (s.trackedClosed) parts.push(plural(s.trackedClosed, "tracked job") + " closed");
  return parts.length ? parts.join(" · ") : "No changes";
}

/** "Scraping job boards · 600 / 1,142" */
export function progressLine(s: Extract<RefreshStatus, { state: "running" }>): string {
  const count =
    s.done !== null && s.of !== null && s.of > 0
      ? ` · ${s.done.toLocaleString("en-US")} / ${s.of.toLocaleString("en-US")}`
      : "";
  return `${s.stepLabel}${count}`;
}
