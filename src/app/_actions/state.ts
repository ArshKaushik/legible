"use server";

import { z } from "zod";
import { applyPatches, LockTimeoutError, StateCorruptError, type State } from "@/lib/db";
import type { Actor } from "@/lib/db/changes";
import type { Patch } from "@/lib/db/patch";
import { STATUS_VALUES, type JobStatus } from "@/lib/statuses";

/**
 * Exactly ONE mutation entry point.
 *
 * A second action would be a second read-modify-write path, which is a second
 * place to forget the lock — and the first time that is noticed is when two
 * tabs disagree about your progress.
 */

export type ActionResult =
  | { ok: true; state: State }
  | {
      ok: false;
      code: "invalid" | "corrupt" | "locked" | "io";
      message: string;
      issues?: string[];
    };

/**
 * The patch union, validated at the boundary.
 *
 * A Server Action is a real HTTP POST whose body anyone can shape, so this is
 * not ceremony even on localhost: it catches your own client bugs loudly, at
 * the edge, instead of letting a malformed patch reach the reducer and fail
 * the schema check on the way out — where the message is about `state.json`
 * rather than about the thing the UI actually sent.
 */
const JobId = z.string().regex(/^[a-z0-9]+_[A-Za-z0-9._-]+$/);
const IsoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Status = z.enum(STATUS_VALUES as readonly [JobStatus, ...JobStatus[]]);

const PatchSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("job.status"), id: JobId, status: Status.nullable() }),
  z.strictObject({ kind: z.literal("job.applied"), id: JobId, date: IsoDate.nullable() }),
  z.strictObject({ kind: z.literal("job.note"), id: JobId, note: z.string().max(4_000) }),
  z.strictObject({ kind: z.literal("move.set"), id: z.string().regex(/^M\d+$/), done: z.boolean() }),
  z.strictObject({
    kind: z.literal("check.set"),
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    value: z.enum(["pass", "fail"]).nullable(),
  }),
  z.strictObject({
    kind: z.literal("post.set"),
    id: z.string().min(1),
    done: z.boolean(),
    // Only the importer sends this; the UI omits it and gets today.
    at: IsoDate.optional(),
  }),
  z.strictObject({
    kind: z.literal("idea.add"),
    id: z.string().regex(/^mine[-_][0-9a-z]+$/),
    title: z.string().min(1).max(500),
    why: z.string().max(4_000).optional(),
    li: z.string().max(4_000).optional(),
  }),
  z.strictObject({ kind: z.literal("idea.remove"), id: z.string().regex(/^mine[-_][0-9a-z]+$/) }),
  z.strictObject({
    kind: z.literal("week.set"),
    week: z.string().regex(/^\d+$/),
    shipped: z.boolean().optional(),
    result: z.string().max(4_000).optional(),
  }),
  z.strictObject({
    kind: z.literal("chapter.set"),
    book: z.string().min(1),
    chapter: z.number().int().nonnegative(),
    posted: z.boolean(),
  }),
  z.strictObject({
    kind: z.literal("import.resolve"),
    oldKey: z.string().min(1),
    assignTo: z.array(JobId),
  }),
]);

/** Batched by default: one lock acquisition and one fsync pair for the whole set. */
const InputSchema = z.array(PatchSchema).min(1).max(500);

/**
 * Who the write came from, as it will appear in `changes.jsonl`.
 *
 * `"replay"` is deliberately NOT accepted here: that label means "this line
 * was reconstructed by `replay.ts`", and a UI claiming it would make the log
 * lie about its own provenance. `"import"` IS accepted, because `/import`
 * genuinely is the migration finishing its job — and the alternative was a
 * second server action, which would be a second read-modify-write path and
 * so a second place to forget the lock.
 */
const ActorSchema = z.enum(["ui", "import"]).default("ui");

/**
 * Apply patches and return the new state.
 *
 * Returns typed results rather than throwing. Next serialises a thrown server
 * error into an opaque digest in production, so the UI would receive
 * "an error occurred" and nothing it could act on — whereas `locked` can say
 * which other window holds the lock, and `corrupt` can point at `.backups/`.
 *
 * No `revalidatePath`. Revalidating re-renders the tree and re-ships the row
 * payload on every status toggle; returning the new state costs a few KB.
 */
export async function applyStatePatches(
  input: unknown,
  actorInput?: unknown
): Promise<ActionResult> {
  const actorParsed = ActorSchema.safeParse(actorInput ?? "ui");
  if (!actorParsed.success) {
    return { ok: false, code: "invalid", message: `unknown actor ${String(actorInput)}` };
  }
  const actor: Actor = actorParsed.data;

  const parsed = InputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid",
      message: "the patches sent by the client did not validate",
      issues: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`),
    };
  }

  try {
    const state = await applyPatches(parsed.data as Patch[], { actor });
    return { ok: true, state };
  } catch (e) {
    if (e instanceof StateCorruptError) {
      return { ok: false, code: "corrupt", message: e.message, issues: [...e.issues] };
    }
    if (e instanceof LockTimeoutError) {
      return {
        ok: false,
        code: "locked",
        message:
          e.heldByPid === null
            ? "another writer holds the database lock"
            : `another process (pid ${e.heldByPid}) holds the database lock — a second ` +
              "`pnpm dev`, or an import script still running",
      };
    }
    return { ok: false, code: "io", message: (e as Error).message };
  }
}
