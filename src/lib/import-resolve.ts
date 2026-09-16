import type { Patch } from "./db/patch";
import type { JobStatus } from "./statuses";

/**
 * What each of `/import`'s four buttons actually means, as patches.
 *
 * Pure and separate from the UI for the usual reason: this is the step that
 * finally writes a status onto a specific requisition, and getting "all of
 * them" wrong would put a claim in your own pipeline that you never made.
 */

/** One unresolved item from `database/import-pending.json`. */
export type PendingItem = {
  kind: "ambiguous" | "unmatched";
  oldKey: string;
  record: { status?: JobStatus; applied?: string; note?: string };
  candidates: string[];
  resolvedAt: string | null;
  resolvedTo: string[] | null;
};

export type Choice =
  /** Assign the old record to exactly one candidate. */
  | { type: "one"; id: string }
  /** Assign it to every candidate. Only ever right for a non-committal status. */
  | { type: "all" }
  /** Keep the record out of state permanently, but log the decision. */
  | { type: "discard" };

/**
 * What the rail's banner needs, reduced from the pending file to three
 * states. Lives here rather than in `server/pending.ts` (which reads the
 * file) so the Rail — a client component — can import the type without
 * pulling in `server-only`: a type-only import is erased before bundling in
 * this toolchain, but this project doesn't lean on that where a plain shared
 * type does the same job with no ambiguity (`@/lib/job.ts` is the same split
 * for harvest data).
 *
 * "no-file" and "clear" both render nothing — a rare-but-real corrupt file
 * does NOT collapse into either. Reporting it as "clear" would hide open
 * questions behind a read error; reporting it as "no-file" would claim a
 * migration was never run when one might well have been. So it gets a
 * banner of its own rather than silently becoming zero.
 */
export type PendingStatus =
  | { kind: "clear" }
  | { kind: "open"; count: number }
  | { kind: "error"; message: string };

/** What `readPendingItems()` in `@/server/pending` returns, reduced here so it stays testable. */
export type PendingReadResult =
  | { ok: true; items: PendingItem[] }
  | { ok: false; reason: "no-file"; message: string }
  | { ok: false; reason: "unreadable"; message: string };

/**
 * The read result reduced to what the rail's banner shows. Pure — no `fs`,
 * so it runs under plain vitest, unlike `pending.ts` itself (`import
 * "server-only"` throws unconditionally on import, even in a Node test
 * environment, so the branching has to live on this side of that line to be
 * testable at all — the same split `status-merge.ts` made in 9b).
 */
export function pendingStatusOf(result: PendingReadResult): PendingStatus {
  if (!result.ok) {
    return result.reason === "no-file" ? { kind: "clear" } : { kind: "error", message: result.message };
  }
  const count = result.items.filter((i) => i.resolvedAt === null).length;
  return count === 0 ? { kind: "clear" } : { kind: "open", count };
}

/**
 * The statuses it is safe to copy to several requisitions at once.
 *
 * "interested in AssemblyAI Senior Design Engineer" is genuinely true of all
 * seven cities. `applied`/`screening`/`onsite`/`offer`/`rejected` are facts
 * about ONE requisition, and duplicating them would put a lie in your own
 * pipeline — so `canFanOut` refuses them, and refuses even a safe status
 * when a note or an applied date is attached, since those are specific too.
 */
export const FANOUT_SAFE: readonly JobStatus[] = ["save-later", "interested", "reach-out"];

export function canFanOut(
  record: PendingItem["record"],
  allowed: readonly JobStatus[] = FANOUT_SAFE
): boolean {
  if (record.applied !== undefined || record.note !== undefined) return false;
  if (record.status === undefined) return false;
  return allowed.includes(record.status);
}

/**
 * The patches for one resolution.
 *
 * Every batch opens with the `import.resolve` marker, which contributes
 * nothing to state and exists so `changes.jsonl` records WHICH candidate you
 * picked and when — including for a discard, where the absence of any job
 * patch is itself the decision worth auditing.
 *
 * Job patches follow the same order the importer uses: `job.status` first,
 * then `job.applied`, because the reducer auto-stamps `applied` on the
 * transition to "applied" and the explicit date has to win.
 */
export function resolutionPatches(item: PendingItem, choice: Choice): Patch[] {
  const ids =
    choice.type === "one"
      ? [choice.id]
      : choice.type === "all"
        ? item.candidates
        : [];

  if (choice.type === "one" && !item.candidates.includes(choice.id)) {
    throw new Error(`${choice.id} is not a candidate for ${item.oldKey}`);
  }
  if (choice.type === "all" && !canFanOut(item.record)) {
    throw new Error(
      `${item.oldKey} carries a status, note or applied date that is about one ` +
        `requisition — copying it to ${item.candidates.length} would assert something untrue`
    );
  }

  const patches: Patch[] = [
    { kind: "import.resolve", oldKey: item.oldKey, assignTo: ids },
  ];

  for (const id of ids) {
    const { status, applied, note } = item.record;
    if (status !== undefined) patches.push({ kind: "job.status", id, status });
    if (applied !== undefined) patches.push({ kind: "job.applied", id, date: applied });
    else if (status === "applied") {
      // Same rule as the importer: the auto-stamp would invent today's date.
      patches.push({ kind: "job.applied", id, date: null });
    }
    if (note !== undefined) patches.push({ kind: "job.note", id, note });
  }

  return patches;
}
