import type { JobStatus } from "./statuses";
import type { State } from "./db/schema";

/**
 * The pure half of the status layer — no React, no server action, no `fs`.
 *
 * Split out of `use-status-store.tsx` for the same reason `patch.ts` has no
 * runtime imports: the store imports the server action, which imports the
 * `server-only` barrel, so anything that reached these helpers through the
 * store could not be imported outside a server-component graph at all. A
 * test for the collision fix had to mock a server action to check a `.map()`.
 *
 * Now `jobs-view.tsx` imports the merge directly and these are testable as
 * what they are: three small, total functions.
 */

/** Status by job id. `null` is an explicit "untouched", same as absent. */
export type StatusMap = Record<string, JobStatus | null>;

/**
 * The projection the table merges into rows. Separate from the full state
 * because the table only needs this slice, and a memo over it should not
 * invalidate when an unrelated note changes.
 */
export function statusMapOf(state: State): StatusMap {
  const out: StatusMap = {};
  for (const [id, record] of Object.entries(state.jobs)) {
    out[id] = record.status ?? null;
  }
  return out;
}

/**
 * Merge status onto rows by their stable `{ats}_{job_id}` id.
 *
 * This is the 44-collision fix in one line. The prototype keyed status by
 * `(company + "|" + title).toLowerCase()`, which collapsed **44 groups
 * covering 101 rows** into shared records — three Brex `Staff Product
 * Designer` reqs in SF, NY and Seattle shared one entry, so marking one
 * applied marked all three, and 57 rows lost their own record entirely.
 * Keyed by id, they are three separate records. `merge-status.test.ts`
 * asserts that against the real harvest, not a fixture.
 *
 * `?? null` rather than leaving the field undefined: `rowPasses` and
 * `statusRank` both branch on it, and "absent" and "explicitly untouched"
 * must read identically to them.
 */
export function mergeStatus<T extends { id: string }>(
  rows: readonly T[],
  statusMap: StatusMap
): (T & { status: JobStatus | null })[] {
  return rows.map((row) => ({ ...row, status: statusMap[row.id] ?? null }));
}

/**
 * Adopt another writer's state only when it is strictly newer.
 *
 * Equal `seq` means the same write arriving twice (a tab that both got the
 * broadcast and then polled), and lower means a stale poll answered after a
 * newer one — adopting either would undo a write that already landed here.
 */
export function shouldAdopt(incomingSeq: number, localSeq: number): boolean {
  return incomingSeq > localSeq;
}
