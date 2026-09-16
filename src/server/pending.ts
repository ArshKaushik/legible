import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  pendingStatusOf,
  type PendingItem,
  type PendingReadResult,
  type PendingStatus,
} from "@/lib/import-resolve";

/**
 * The one place that reads `database/import-pending.json`.
 *
 * Deliberately NOT memoised, unlike `harvest.ts`. That file only changes on
 * a re-harvest; this one changes every time someone resolves a question at
 * `/import`, and the root layout's banner count has to see that on the very
 * next request — a stale memo here would mean "N still need a home" lying
 * about N.
 *
 * `unmatched` entries and resolved ones are never removed by anything, so a
 * missing file means only one thing: the import has never been run.
 */
const PENDING_PATH = join(process.cwd(), "database", "import-pending.json");

export async function readPendingItems(): Promise<PendingReadResult> {
  let raw: string;
  try {
    raw = await readFile(PENDING_PATH, "utf8");
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    return err.code === "ENOENT"
      ? { ok: false, reason: "no-file", message: "no-file" }
      : {
          ok: false,
          reason: "unreadable",
          message: `could not read database/import-pending.json: ${err.message}`,
        };
  }
  try {
    const items = JSON.parse(raw) as PendingItem[];
    return { ok: true, items };
  } catch (e) {
    return {
      ok: false,
      reason: "unreadable",
      message: `database/import-pending.json is not valid JSON: ${(e as Error).message}`,
    };
  }
}

/** For the rail's banner. The reduction itself is `pendingStatusOf` in `@/lib/import-resolve`. */
export async function getPendingStatus(): Promise<PendingStatus> {
  return pendingStatusOf(await readPendingItems());
}
