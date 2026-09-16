import { readState } from "@/lib/db";

/**
 * The full state, fetched only after `/api/state/seq` says it changed.
 *
 * A few KB — realistically tens of job records, not 860, since a record only
 * exists once you have actually touched that role.
 *
 * Read-only by construction: every write goes through the single server
 * action in `src/app/_actions/state.ts`, which is the only path that takes
 * the lock. A POST here would be a second read-modify-write path, and the
 * first time that is noticed is when two tabs disagree about your progress.
 */
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const state = await readState();
  return Response.json(state, { headers: { "Cache-Control": "no-store" } });
}
