import { z } from "zod";
import { STATUS_VALUES, type JobStatus } from "@/lib/statuses";

/**
 * The shape of `database/state.json`.
 *
 * `strictObject` throughout, on purpose. An unknown key means either a typo or
 * a migration that never ran, and both should be loud. The cost is that adding
 * a field requires a version bump — which is the point, not a side effect.
 *
 * The schema's real job is narrow but critical: make a malformed state file
 * fail *loudly* instead of resetting progress to empty. Every `parse` here is
 * on the read path, and every write reads first, so a throw can never be
 * followed by a write that persists the emptiness.
 */

export const CURRENT_VERSION = 1;

/* ─ primitives ──────────────────────────────────────────────────────────── */

/** `2026-09-15T18:22:01.145Z` — UTC, milliseconds, no offset form. */
const ISO_TS = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
    "must be an ISO timestamp in UTC with milliseconds"
  )
  .refine((s) => !Number.isNaN(Date.parse(s)), "not a real instant");

/**
 * `2026-09-15`. Refined against `Date`, because the regex alone accepts
 * `2026-02-31` — a date that sorts fine and does not exist.
 */
const ISO_DATE = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, "must be YYYY-MM-DD")
  .refine((s) => s === new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10), {
    message: "not a real calendar date",
  });

/**
 * `{ats}_{job_id}` — e.g. `ashby_4fbfa699-…`, `greenhouse_6131079004`,
 * `corpus_corpus-jd-product-designer-wispr-flow`.
 *
 * Verified against the current harvest: all 841 ids match, across all eight
 * ATS prefixes. The underscore is required because it is the join between the
 * two halves; an id without one means the importer changed its derivation, and
 * a silently-accepted new id shape would fan job state out across two
 * incompatible key spaces.
 */
const JOB_ID = z
  .string()
  .regex(/^[a-z0-9]+_[A-Za-z0-9._-]+$/, "must be {ats}_{job_id}");

/** Derived from `statuses.ts`, so the picker and the schema cannot disagree. */
const STATUS = z.enum(STATUS_VALUES as readonly [JobStatus, ...JobStatus[]]);

/* ─ containers ──────────────────────────────────────────────────────────── */

/** A note is bounded so one pasted job description cannot unbound a log line. */
export const MAX_NOTE_CHARS = 4_000;

/**
 * What you recorded about one requisition.
 *
 * `note` is `min(1)`: an empty string is not a note, it is a deleted one, and
 * the patch layer deletes whole entries rather than writing empty leaves.
 * The refine enforces the same idea one level up — an entry carrying only an
 * `updatedAt` is a ghost record, and ghosts inflate every count in the UI.
 *
 * The `max` is not a UI preference, it is what keeps the append-only log
 * atomic. A change record carries the WHOLE `from` and `to` value, so an
 * unbounded note appears twice in one line; a single `write(2)` on an
 * `O_APPEND` file is what the kernel serialises against other writers, and a
 * line large enough to risk a short write stops being one record.
 * `appendLineDurable` enforces the hard ceiling; this keeps ordinary use far
 * below it and fails at the point where the text is entered rather than at
 * the point where it is written.
 */
export const JobRecordSchema = z
  .strictObject({
    status: STATUS.optional(),
    applied: ISO_DATE.optional(),
    note: z.string().min(1).max(MAX_NOTE_CHARS).optional(),
    updatedAt: ISO_TS.optional(),
  })
  .refine(
    (r) => r.status !== undefined || r.applied !== undefined || r.note !== undefined,
    { message: "empty job record — delete the entry instead of storing {}" }
  );

/** Absent means false. `false` is never stored, so the map stays sparse. */
export const MovesSchema = z.record(
  z.string().regex(/^M\d+$/, "move ids are M1, M2, …"),
  z.literal(true)
);

/**
 * Keyed `"2026-09"`, never `"Sep 2026"`. A display label as a primary key
 * sorts wrong (Apr < Aug < Dec) and breaks the moment a formatter changes.
 */
export const ChecksSchema = z.record(
  z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "month keys are YYYY-MM"),
  z.enum(["pass", "fail"])
);

export const PostedSchema = z.record(
  z.string().min(1),
  z.strictObject({ at: ISO_DATE, note: z.string().min(1).optional() })
);

/**
 * A keyed MAP, not an array — the one shape decision here that is not
 * cosmetic. An array index is not a stable address, so it cannot produce a
 * meaningful log `ref`, and two tabs both appending emit two patches that both
 * mean "append": genuinely ambiguous, and no lock resolves it.
 *
 * Because a map has no inherent order, `order` is required rather than
 * optional. Making it optional would push ordering back onto key iteration,
 * which is exactly the property an array was rejected for.
 */
export const MyIdeasSchema = z.record(
  // The prototype emits `mine-<epoch ms>` (`social.html:1033`), with a HYPHEN,
  // not the `mine_` the plan assumed. Both are accepted so the migration can
  // carry old ids through verbatim: rewriting an id during an import is
  // precisely how you lose the record it pointed at.
  z.string().regex(/^mine[-_][0-9a-z]+$/, "ids are mine-<epoch> or mine_<base36>"),
  z.strictObject({
    title: z.string().min(1),
    createdAt: ISO_TS,
    order: z.number().int().nonnegative(),
    // `why` and `li` are the two fields a user idea actually carries
    // (`social.html:1034-1037`). The rest of that literal — pillar, mins,
    // platform, source, companies, x — is constant for every hand-added idea,
    // so it is render-time default rather than state worth persisting.
    why: z.string().min(1).optional(),
    li: z.string().min(1).optional(),
  })
);

export const WeeksSchema = z.record(
  z.string().regex(/^\d+$/, "week keys are the week number"),
  z
    .strictObject({
      shipped: z.literal(true).optional(),
      result: z.string().min(1).optional(),
    })
    .refine((w) => w.shipped !== undefined || w.result !== undefined, {
      message: "empty week — delete the entry instead of storing {}",
    })
);

/** book id → chapter number → true. Absent means unread. */
export const ChaptersSchema = z.record(
  z.string().min(1),
  z.record(z.string().regex(/^\d+$/, "chapter keys are numbers"), z.literal(true))
);

/* ─ the root ────────────────────────────────────────────────────────────── */

export const StateSchema = z.strictObject({
  version: z.literal(CURRENT_VERSION),
  /**
   * Monotonic, and NOT optional. Without it, "log before snapshot" leaves
   * evidence you cannot act on, because nothing says which log lines are
   * already folded into the snapshot. With it, recovery is mechanical:
   * maxLogSeq > seq means a crash mid-write and the tail replays; maxLogSeq <
   * seq means the log was truncated by hand, which must refuse to write.
   */
  seq: z.number().int().nonnegative(),
  updatedAt: ISO_TS,
  jobs: z.record(JOB_ID, JobRecordSchema),
  moves: MovesSchema,
  checks: ChecksSchema,
  posted: PostedSchema,
  myIdeas: MyIdeasSchema,
  weeks: WeeksSchema,
  chapters: ChaptersSchema,
});

export type State = z.infer<typeof StateSchema>;
export type JobRecord = z.infer<typeof JobRecordSchema>;

/**
 * Freeze every level, not just the root.
 *
 * `Object.freeze` is shallow, so a frozen `DEFAULT_STATE` still hands out a
 * writable `.jobs`. That matters because `readState()` returns this exact
 * object when `state.json` is absent: one caller doing `state.jobs[id] = …`
 * would mutate the module-level constant, and every later "fresh" read in the
 * same process would inherit it. A process-wide leak, from code that looks
 * local.
 *
 * It also makes the phase-1b reducer's purity enforceable rather than
 * aspirational — a reducer that mutates its input throws here instead of
 * quietly succeeding.
 */
function deepFreeze<T>(o: T): T {
  if (o === null || typeof o !== "object" || Object.isFrozen(o)) return o;
  Object.freeze(o);
  for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
  return o;
}

/**
 * The value a missing `state.json` reads as — and only a missing one. A file
 * that exists but fails to parse throws instead, which is the whole difference
 * between this and the prototype's silent reset.
 *
 * `updatedAt` is the epoch rather than `new Date()` so this stays a genuine
 * constant: a module-level clock read would make two imports disagree and put
 * a non-deterministic value into every test fixture.
 */
export const DEFAULT_STATE: State = deepFreeze({
  version: CURRENT_VERSION,
  seq: 0,
  updatedAt: "1970-01-01T00:00:00.000Z",
  jobs: {},
  moves: {},
  checks: {},
  posted: {},
  myIdeas: {},
  weeks: {},
  chapters: {},
} as State);

/**
 * zod issues as `path: message` lines, for `StateCorruptError`.
 *
 * Nested issues are unwrapped rather than dropped. zod reports a bad record
 * KEY as `invalid_key` with the flat message "Invalid key in record" and puts
 * the key schema's own message — the one that says what a valid key looks
 * like — in a nested `issues` array. Reporting only the outer message tells
 * you a key is wrong but never which shape it should have been, which is the
 * entire diagnostic value of validating keys. `invalid_element` and
 * `invalid_union` nest the same way.
 */
export function formatIssues(error: z.ZodError): string[] {
  const lines: string[] = [];

  const walk = (issues: readonly z.core.$ZodIssue[], prefix: readonly PropertyKey[]) => {
    for (const issue of issues) {
      const path = [...prefix, ...issue.path];
      const label = path.length ? path.join(".") : "(root)";
      const nested = "issues" in issue ? issue.issues : undefined;

      if (nested && nested.length > 0) {
        // The outer message is a wrapper ("Invalid key in record"); the inner
        // ones carry the actual constraint. Keep only the inner ones.
        walk(nested, path);
      } else {
        lines.push(`${label}: ${issue.message}`);
      }
    }
  };

  walk(error.issues, []);
  return lines;
}
