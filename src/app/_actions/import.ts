"use server";

import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import type { PendingItem } from "@/lib/import-resolve";

/**
 * `database/import-pending.json` bookkeeping — and ONLY that.
 *
 * Deliberately not part of `applyStatePatches`, and deliberately not a
 * general-purpose file writer. The "exactly one mutation entry point" rule
 * that governs `state.json` is about the locked, logged, atomic write path
 * for STATE; this file is a to-do list beside it, and folding it into the
 * state action would mean a resolution that half-applied could leave the
 * ledger and the list disagreeing.
 *
 * The ordering matters and is the caller's job: patches land through
 * `applyStatePatches` FIRST, and only a successful write gets stamped here.
 * If this call fails, the item stays unresolved and re-resolving it is a
 * no-op on state (every patch is an absolute value), so the worst case is
 * being asked the same question twice rather than losing the answer.
 *
 * Entries are stamped IN PLACE and never removed — phase 10c's rule, so the
 * file stays a permanent record of what the migration could not place.
 */

const PENDING_PATH = join(process.cwd(), "database/import-pending.json");

const Input = z.strictObject({
  oldKey: z.string().min(1),
  /** The ids the record was assigned to. Empty means discarded on purpose. */
  assignTo: z.array(z.string().regex(/^[a-z0-9]+_[A-Za-z0-9._-]+$/)),
});

export type ResolveResult =
  | { ok: true; remaining: number }
  | { ok: false; message: string };

export async function markPendingResolved(input: unknown): Promise<ResolveResult> {
  const parsed = Input.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "the resolution sent by the client did not validate" };
  }
  const { oldKey, assignTo } = parsed.data;

  let items: PendingItem[];
  try {
    items = JSON.parse(await readFile(PENDING_PATH, "utf8")) as PendingItem[];
  } catch (e) {
    return {
      ok: false,
      message:
        (e as NodeJS.ErrnoException).code === "ENOENT"
          ? "database/import-pending.json is missing — run `pnpm import:legacy --write` first"
          : `could not read database/import-pending.json: ${(e as Error).message}`,
    };
  }

  const target = items.find((i) => i.oldKey === oldKey && i.resolvedAt === null);
  if (!target) {
    // Not an error worth shouting about: two tabs resolving the same item is
    // the obvious way to get here, and the state patches are idempotent.
    return { ok: true, remaining: items.filter((i) => i.resolvedAt === null).length };
  }

  target.resolvedAt = new Date().toISOString();
  target.resolvedTo = assignTo;

  try {
    await writeFile(PENDING_PATH, JSON.stringify(items, null, 2) + "\n", "utf8");
  } catch (e) {
    return { ok: false, message: `could not write the pending file: ${(e as Error).message}` };
  }

  return { ok: true, remaining: items.filter((i) => i.resolvedAt === null).length };
}
