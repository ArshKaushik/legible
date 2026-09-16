import type { Patch } from "./db/patch";
import type { State } from "./db/schema";
import { MAX_NOTE_CHARS } from "./db/schema";
import { STATUS_VALUES, type JobStatus } from "./statuses";
import { canFanOut, type PendingItem } from "./import-resolve";

/** What `database/import-pending.json` holds, one entry per unplaceable key. */
export type PendingRecord = PendingItem;

/**
 * The migration's decisions, as one pure function.
 *
 * No `fs`, no clock, no network — the same discipline `patch.ts` follows, and
 * for the same reason: this is the code that decides where five years of
 * someone's real progress lands, so it has to be testable without a disk and
 * auditable without running it.
 *
 * Everything here was verified against the prototypes rather than taken from
 * the phase spec, which was wrong or incomplete on four points (see the notes
 * on `JOB_KEY`, `POSTED_NOTE`, `IDEA_CONSTANT_WHY` and `CHECK_LABEL` below).
 *
 * The governing rule is that this function never guesses. A value it cannot
 * place with certainty goes into a report bucket, and buckets are the output
 * alongside the patches — 10b's `/import` UI exists because ~41 key
 * collisions genuinely cannot be resolved from the data.
 */

/* ─ what the old pages actually wrote ───────────────────────────────────── */

/**
 * `arsh.jobs.v1.s:<company>|<title>` — note the **`s:`**, which the phase
 * spec omits (`jobs.html:1066-1067`: `lsGet("s:" + key(j))`). Miss it and
 * every job key looks unrecognised.
 *
 * The bare part is `(co + "|" + t).toLowerCase().replace(/\s+/g," ").trim()`
 * (`jobs.html:1065`), which is exactly what `import_harvest.py:121-126`
 * reproduces into `oldkeys.json` — deliberately in Python, because JS and
 * Python disagree on Unicode `\s` and this is the one place a subtle
 * difference silently misfiles real progress.
 */
const JOB_KEY = /^arsh\.jobs\.v1\.s:(.+)$/;

const SKILLGAP_DONE = "arsh.skillgap.v1.done";
const SKILLGAP_CHECKS = "arsh.skillgap.v1.checks";
const SOCIAL_DONE = "arsh.social.v1.done";
const SOCIAL_MINE = "arsh.social.v1.mine";
const SOCIAL_LOG = "arsh.social.v1.log";
const SOCIAL_BOOKS = "arsh.social.v1.books";

/** `dashboard.html:2614`, so a label parses the same way it was written. */
const MONTHS: Record<string, number> = {
  Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6,
  Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12,
};

/** `dashboard.html:2626` — `"Sep 2026"`, and nothing else is a month. */
const CHECK_LABEL = /^([A-Z][a-z]{2})\s+(\d{4})$/;

/**
 * `addIdea` writes this exact sentence into `why` for every hand-added idea
 * (`social.html:1035`), and there is no edit path anywhere in the file that
 * changes it — every other `.why` reference is a read. So it is render-time
 * boilerplate, not something the person wrote, and importing it would put
 * words in your mouth in your own state file.
 *
 * (The phase spec lists `why` and `li` as fields "a user idea actually
 * carries". At creation only `title` is user input; `why` is this constant
 * and `li`/`x` start empty. They are still carried WHEN they differ, so a
 * hand-edited store loses nothing.)
 */
const IDEA_CONSTANT_WHY = "Your own. Written down before it evaporated.";

/** The rest of `addIdea`'s literal — identical for every idea, so not state. */
const IDEA_RENDER_DEFAULTS = [
  "pillar", "mins", "repeat", "platform", "source", "closes", "x", "mine", "companies",
];

const ISO_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/* ─ the shapes this produces ────────────────────────────────────────────── */

export type RawExport = {
  /** Which prototype file and browser this came from, for the report. */
  page?: string;
  userAgent?: string;
  exportedAt?: string;
  /** Raw, unparsed strings exactly as `localStorage` held them. */
  entries: Record<string, string>;
};

/** Something that could not be placed with certainty. Never dropped. */
export type Issue = {
  key: string;
  reason: string;
  /** The value verbatim, so the report is enough to act on by hand. */
  value?: string;
};

export type JobBucket = {
  legacyKey: string;
  record: { status?: JobStatus; applied?: string; note?: string };
  /** Candidate ids from `oldkeys.json`. */
  ids: string[];
};

export type ImportPlan = {
  /** Applied in order. Empty for a plan that resolves nothing by itself. */
  patches: Patch[];
  jobs: {
    /** Exactly one candidate id — safe to apply. */
    matched: (JobBucket & { id: string })[];
    /** The requisition is gone from the harvest. Kept as a record, never guessed at. */
    unmatched: JobBucket[];
    /** 2+ candidates. 10b's UI exists for these; nothing is applied. */
    ambiguous: JobBucket[];
    /** 2+ candidates, resolved to ALL of them by the opt-in `--fanout-statuses`. */
    fannedOut: JobBucket[];
  };
  counts: {
    keysSeen: number;
    exports: number;
    /** The old code wrote a record on every `onchange`, including clearing a note. */
    emptyJobRecordsDropped: number;
    moves: number;
    checks: number;
    posted: number;
    ideas: number;
    weeks: number;
    chapters: number;
    /** Render-time defaults on ideas, counted rather than silently discarded. */
    ideaDefaultsDropped: number;
  };
  /** Same key, different values across two exports. Never picked between. */
  conflicts: { key: string; values: string[] }[];
  /** Malformed, out-of-range or otherwise unplaceable. */
  issues: Issue[];
  /** Matched the `arsh.*.v1.` prefix but belongs to no known family. */
  unrecognised: Issue[];
};

/* ─ "the state already says this" ───────────────────────────────────────── */

/**
 * True when applying `patch` would change nothing worth recording.
 *
 * The reducer's own no-op detection is not enough here, because `writeJob`
 * refreshes `updatedAt` on every write — so re-importing an unchanged status
 * still produces a different record, a log line, and an `updatedAt` that now
 * lies about when you last touched the role.
 *
 * That matters because re-running IS an expected path: the export snippet
 * tells you to run it in every browser profile, so finding another export
 * later and re-importing with `--merge` is normal rather than a mistake. A
 * second run should be silent, not seventeen fresh log lines.
 *
 * Compares only meaningful fields, deliberately — `updatedAt` is bookkeeping,
 * not something the old store had an opinion about.
 */
export function isRedundant(state: State, patch: Patch): boolean {
  switch (patch.kind) {
    case "job.status":
      return (state.jobs[patch.id]?.status ?? null) === patch.status;
    case "job.applied":
      return (state.jobs[patch.id]?.applied ?? null) === patch.date;
    case "job.note":
      return (state.jobs[patch.id]?.note ?? "") === patch.note;
    case "move.set":
      return (state.moves[patch.id] === true) === patch.done;
    case "check.set":
      return (state.checks[patch.month] ?? null) === patch.value;
    case "post.set":
      // The date is never rewritten on an existing record, so presence is
      // the only thing this patch can still change.
      return (state.posted[patch.id] !== undefined) === patch.done;
    case "idea.add":
      // `idea.add` is already a no-op for an existing id, and re-creating
      // would reset `order`/`createdAt` if it were not.
      return state.myIdeas[patch.id] !== undefined;
    case "week.set": {
      const week = state.weeks[patch.week];
      if (!week) return patch.shipped === undefined && patch.result === undefined;
      return (
        (patch.shipped === undefined || (week.shipped === true) === patch.shipped) &&
        (patch.result === undefined || (week.result ?? "") === patch.result)
      );
    }
    case "chapter.set":
      return (state.chapters[patch.book]?.[String(patch.chapter)] === true) === patch.posted;
    case "idea.remove":
      return state.myIdeas[patch.id] === undefined;
    case "import.resolve":
      // An audit marker. It asserts "you chose this, then" and is never
      // redundant, because the choice is the record.
      return false;
  }
}

/**
 * Split a plan's patches into what would change something and what the state
 * already says. Used by the importer so a second `--merge` run is silent.
 */
export function partitionRedundant(
  state: State,
  patches: Patch[]
): { apply: Patch[]; alreadyCurrent: Patch[] } {
  const apply: Patch[] = [];
  const alreadyCurrent: Patch[] = [];
  for (const patch of patches) {
    (isRedundant(state, patch) ? alreadyCurrent : apply).push(patch);
  }
  return { apply, alreadyCurrent };
}

/* ─ merging several exports ─────────────────────────────────────────────── */

/**
 * One key/value map from N export files.
 *
 * `file://` storage does not cross browsers, so several exports are the
 * normal case rather than the exception, and the same key appearing twice
 * with DIFFERENT values is a real disagreement between two browsers about
 * your own progress. That is reported and excluded, never resolved by
 * last-write-wins — whichever file happened to be listed last is not
 * evidence.
 */
export function mergeExports(exports: RawExport[]): {
  entries: Map<string, string>;
  conflicts: { key: string; values: string[] }[];
} {
  const seen = new Map<string, Set<string>>();
  for (const file of exports) {
    for (const [key, value] of Object.entries(file.entries ?? {})) {
      (seen.get(key) ?? seen.set(key, new Set()).get(key)!).add(value);
    }
  }

  const entries = new Map<string, string>();
  const conflicts: { key: string; values: string[] }[] = [];
  for (const [key, values] of seen) {
    if (values.size === 1) entries.set(key, [...values][0]);
    else conflicts.push({ key, values: [...values] });
  }
  return { entries, conflicts };
}

/* ─ the plan ────────────────────────────────────────────────────────────── */

function parseJson(raw: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** `"Sep 2026"` → `"2026-09"`, or null if it is not a month label. */
export function monthKey(label: string): string | null {
  const m = CHECK_LABEL.exec(label);
  if (!m) return null;
  const month = MONTHS[m[1]];
  if (!month) return null;
  return `${m[2]}-${String(month).padStart(2, "0")}`;
}

/**
 * Build the whole plan. Pure: same inputs, same plan, every time.
 *
 * `oldkeys` is `oldkeys.json` — legacy key → candidate ids. `existingPosted`
 * is only used to leave already-dated posted records alone.
 */
export function planImport({
  exports,
  oldkeys,
  fanout,
}: {
  exports: RawExport[];
  oldkeys: Record<string, string[]>;
  /**
   * Statuses allowed to go to ALL candidates of an ambiguous key, opt-in and
   * empty by default (`--fanout-statuses=save-later,interested,reach-out`).
   *
   * `canFanOut` in `import-resolve.ts` is the single rule both this and
   * `/import`'s "all of them" button apply, so the CLI shortcut and the UI
   * button cannot disagree about what is safe to duplicate.
   */
  fanout?: readonly JobStatus[];
}): ImportPlan {
  const { entries, conflicts } = mergeExports(exports);
  const patches: Patch[] = [];
  const issues: Issue[] = [];
  const unrecognised: Issue[] = [];
  const matched: (JobBucket & { id: string })[] = [];
  const unmatched: JobBucket[] = [];
  const ambiguous: JobBucket[] = [];
  const fannedOut: JobBucket[] = [];
  const counts: ImportPlan["counts"] = {
    keysSeen: entries.size,
    exports: exports.length,
    emptyJobRecordsDropped: 0,
    moves: 0,
    checks: 0,
    posted: 0,
    ideas: 0,
    weeks: 0,
    chapters: 0,
    ideaDefaultsDropped: 0,
  };

  for (const [key, raw] of [...entries].sort(([a], [b]) => a.localeCompare(b))) {
    const jobMatch = JOB_KEY.exec(key);

    if (jobMatch) {
      readJobKey(jobMatch[1], key, raw);
      continue;
    }
    switch (key) {
      case SKILLGAP_DONE: readMoves(key, raw); break;
      case SKILLGAP_CHECKS: readChecks(key, raw); break;
      case SOCIAL_DONE: readPosted(key, raw); break;
      case SOCIAL_MINE: readIdeas(key, raw); break;
      case SOCIAL_LOG: readWeeks(key, raw); break;
      case SOCIAL_BOOKS: readBooks(key, raw); break;
      default:
        // `done` exists in TWO namespaces meaning two different things
        // (moves in skillgap, posted ideas in social), so this matches on
        // the FULL prefixed key. Keying on the bare name would merge your
        // plan ticks into your posted-idea log and lose both.
        unrecognised.push({ key, reason: "no known key family", value: raw });
    }
  }

  return {
    patches,
    jobs: { matched, unmatched, ambiguous, fannedOut },
    counts,
    conflicts,
    issues,
    unrecognised,
  };

  /* ─ per-family readers ──────────────────────────────────────────────── */

  function readJobKey(legacyKey: string, key: string, raw: string) {
    const parsed = parseJson(raw);
    if (!parsed.ok || !isPlainObject(parsed.value)) {
      issues.push({ key, reason: "job value is not a JSON object", value: raw });
      return;
    }
    const src = parsed.value;
    const record: JobBucket["record"] = {};

    const status = src.status;
    if (typeof status === "string" && status !== "") {
      if ((STATUS_VALUES as readonly string[]).includes(status)) {
        record.status = status as JobStatus;
      } else {
        issues.push({ key, reason: `unknown status "${status}"`, value: raw });
      }
    }

    const applied = src.applied;
    if (typeof applied === "string" && applied !== "") {
      if (ISO_DATE.test(applied)) record.applied = applied;
      else issues.push({ key, reason: `applied is not YYYY-MM-DD: "${applied}"`, value: raw });
    }

    const note = typeof src.note === "string" ? src.note.trim() : "";
    if (note !== "") {
      if (note.length <= MAX_NOTE_CHARS) record.note = note;
      else {
        // Reported with the text, so a long note is recoverable by hand
        // rather than silently truncated into something you did not write.
        issues.push({
          key,
          reason: `note is ${note.length} chars, over the ${MAX_NOTE_CHARS} limit — not imported`,
          value: note,
        });
      }
    }

    for (const extra of Object.keys(src)) {
      if (!["status", "applied", "note"].includes(extra)) {
        issues.push({ key, reason: `unknown job field "${extra}"`, value: raw });
      }
    }

    // The old page wrote a record on every `onchange` (`jobs.html:1237,1268`),
    // including one that only cleared a note — so `{}` and `{status:""}` are
    // everywhere and mean nothing.
    if (record.status === undefined && record.applied === undefined && record.note === undefined) {
      counts.emptyJobRecordsDropped++;
      return;
    }

    const ids = oldkeys[legacyKey] ?? [];
    const bucket: JobBucket = { legacyKey, record, ids };

    if (ids.length === 0) {
      unmatched.push(bucket);
      return;
    }
    if (ids.length > 1) {
      // 41 groups covering 93 rows in the harvest on disk (the plan's 44/101
      // was measured against an older 860-row one, so `/import` counts them
      // at render time rather than quoting a number).
      // `company + title + location` is also
      // not unique (Meta has three same-city, same-title rows), so there is
      // no heuristic to reach for — 10b asks.
      //
      // The one exception is opt-in and narrow: a non-committal status with
      // no note and no applied date says the same true thing about every
      // candidate ("interested in this role, wherever it is"). Anything
      // else stays a question.
      if (fanout?.length && canFanOut(record, fanout)) {
        for (const id of ids) {
          patches.push({ kind: "job.status", id, status: record.status! });
        }
        fannedOut.push({ ...bucket, ids });
        return;
      }
      ambiguous.push(bucket);
      return;
    }

    const id = ids[0];
    matched.push({ ...bucket, id });

    // Order matters. `job.status` auto-stamps `applied` on the transition to
    // "applied" when none exists, so the explicit date has to come second to
    // win. `patch.ts` documents that asymmetry; this relies on it.
    if (record.status !== undefined) {
      patches.push({ kind: "job.status", id, status: record.status });
    }
    if (record.applied !== undefined) {
      patches.push({ kind: "job.applied", id, date: record.applied });
    } else if (record.status === "applied") {
      // Faithfulness over convenience: an old record that says "applied"
      // with no date gets the auto-stamp from the patch above, which would
      // be TODAY — a date you never recorded. Clearing it keeps the record
      // exactly as true as it was.
      patches.push({ kind: "job.applied", id, date: null });
      issues.push({
        key,
        reason: 'status "applied" with no date — imported without one rather than stamping today',
      });
    }
    if (record.note !== undefined) {
      patches.push({ kind: "job.note", id, note: record.note });
    }
  }

  function readMoves(key: string, raw: string) {
    const parsed = parseJson(raw);
    if (!parsed.ok || !isPlainObject(parsed.value)) {
      issues.push({ key, reason: "moves value is not a JSON object", value: raw });
      return;
    }
    for (const [id, value] of Object.entries(parsed.value)) {
      if (!/^M\d+$/.test(id)) {
        issues.push({ key, reason: `move id "${id}" is not M<number>`, value: JSON.stringify(value) });
        continue;
      }
      // `dashboard.html:2678` only ever stores `true` and deletes to clear,
      // so anything else is not a tick and is not treated as one.
      if (value !== true) {
        issues.push({ key, reason: `move "${id}" is not true`, value: JSON.stringify(value) });
        continue;
      }
      patches.push({ kind: "move.set", id, done: true });
      counts.moves++;
    }
  }

  function readChecks(key: string, raw: string) {
    const parsed = parseJson(raw);
    if (!parsed.ok || !isPlainObject(parsed.value)) {
      issues.push({ key, reason: "checks value is not a JSON object", value: raw });
      return;
    }
    for (const [label, value] of Object.entries(parsed.value)) {
      const month = monthKey(label);
      if (!month) {
        issues.push({ key, reason: `month label "${label}" does not parse`, value: JSON.stringify(value) });
        continue;
      }
      if (value !== "pass" && value !== "fail") {
        issues.push({ key, reason: `check "${label}" is not pass/fail`, value: JSON.stringify(value) });
        continue;
      }
      patches.push({ kind: "check.set", month, value });
      counts.checks++;
    }
  }

  function readPosted(key: string, raw: string) {
    const parsed = parseJson(raw);
    if (!parsed.ok || !isPlainObject(parsed.value)) {
      issues.push({ key, reason: "posted value is not a JSON object", value: raw });
      return;
    }
    for (const [id, value] of Object.entries(parsed.value)) {
      if (!isPlainObject(value)) {
        issues.push({ key, reason: `posted "${id}" is not an object`, value: JSON.stringify(value) });
        continue;
      }
      const at = value.at;
      if (typeof at === "string" && ISO_DATE.test(at)) {
        patches.push({ kind: "post.set", id, done: true, at });
      } else {
        // The tick is the primary fact and is kept; the date is disclosed as
        // unknown rather than quietly presented as the day you posted.
        patches.push({ kind: "post.set", id, done: true });
        issues.push({
          key,
          reason: `posted "${id}" has no usable date — imported with the import date instead`,
          value: JSON.stringify(value),
        });
      }
      // Verified: `social.html:822-824` only ever writes `{at}`, despite its
      // own comment at :818 claiming `{at, note}`. A note here would be
      // hand-written into localStorage, and `post.set` cannot carry one, so
      // it is reported rather than dropped.
      for (const extra of Object.keys(value)) {
        if (extra !== "at") {
          issues.push({
            key,
            reason: `posted "${id}" carries "${extra}", which the patch layer cannot express — not imported`,
            value: JSON.stringify(value),
          });
        }
      }
      counts.posted++;
    }
  }

  function readIdeas(key: string, raw: string) {
    const parsed = parseJson(raw);
    if (!parsed.ok) {
      issues.push({ key, reason: "ideas value is not JSON", value: raw });
      return;
    }
    // `social.html:819` seeds this as an ARRAY, not a map.
    if (!Array.isArray(parsed.value)) {
      issues.push({ key, reason: "ideas value is not an array", value: raw });
      return;
    }
    for (const entry of parsed.value) {
      if (!isPlainObject(entry)) {
        issues.push({ key, reason: "idea entry is not an object", value: JSON.stringify(entry) });
        continue;
      }
      const id = entry.id;
      // `mine-<epoch ms>`, with a HYPHEN (`social.html:1032`). Carried
      // through verbatim — rewriting an id during an import is how you lose
      // the record it pointed at. The epoch also means the original creation
      // time stays recoverable from the id, which is why `createdAt` being
      // stamped at import time loses nothing.
      if (typeof id !== "string" || !/^mine[-_][0-9a-z]+$/.test(id)) {
        issues.push({ key, reason: `idea id "${String(id)}" is not mine-<epoch>`, value: JSON.stringify(entry) });
        continue;
      }
      const title = typeof entry.title === "string" ? entry.title.trim() : "";
      if (title === "") {
        issues.push({ key, reason: `idea "${id}" has no title`, value: JSON.stringify(entry) });
        continue;
      }
      const patch: Patch = { kind: "idea.add", id, title };
      const why = typeof entry.why === "string" ? entry.why.trim() : "";
      if (why !== "" && why !== IDEA_CONSTANT_WHY) patch.why = why;
      const li = typeof entry.li === "string" ? entry.li.trim() : "";
      if (li !== "") patch.li = li;
      patches.push(patch);
      counts.ideas++;
      for (const field of Object.keys(entry)) {
        if (IDEA_RENDER_DEFAULTS.includes(field)) counts.ideaDefaultsDropped++;
      }
    }
  }

  function readWeeks(key: string, raw: string) {
    const parsed = parseJson(raw);
    if (!parsed.ok || !isPlainObject(parsed.value)) {
      issues.push({ key, reason: "weeks value is not a JSON object", value: raw });
      return;
    }
    for (const [week, value] of Object.entries(parsed.value)) {
      if (!/^\d+$/.test(week)) {
        issues.push({ key, reason: `week key "${week}" is not a number`, value: JSON.stringify(value) });
        continue;
      }
      if (!isPlainObject(value)) {
        issues.push({ key, reason: `week "${week}" is not an object`, value: JSON.stringify(value) });
        continue;
      }
      const patch: Patch = { kind: "week.set", week };
      // The schema stores `shipped` as `literal(true)`; `false` is the
      // absence of a tick, not a stored value.
      if (value.shipped === true) patch.shipped = true;
      const result = typeof value.result === "string" ? value.result.trim() : "";
      if (result !== "") patch.result = result;
      if (patch.shipped === undefined && patch.result === undefined) continue;
      patches.push(patch);
      counts.weeks++;
    }
  }

  function readBooks(key: string, raw: string) {
    const parsed = parseJson(raw);
    if (!parsed.ok || !isPlainObject(parsed.value)) {
      issues.push({ key, reason: "books value is not a JSON object", value: raw });
      return;
    }
    for (const [book, chapters] of Object.entries(parsed.value)) {
      if (!isPlainObject(chapters)) {
        issues.push({ key, reason: `book "${book}" is not an object`, value: JSON.stringify(chapters) });
        continue;
      }
      for (const [chapter, value] of Object.entries(chapters)) {
        if (!/^\d+$/.test(chapter)) {
          issues.push({ key, reason: `chapter key "${chapter}" in "${book}" is not a number` });
          continue;
        }
        // `social.html:1157` stores the NUMBER 1 and deletes to clear, so
        // anything truthy is a tick and the schema's `true` is the new form.
        if (!value) {
          issues.push({ key, reason: `chapter ${chapter} in "${book}" is falsy`, value: JSON.stringify(value) });
          continue;
        }
        patches.push({ kind: "chapter.set", book, chapter: Number(chapter), posted: true });
        counts.chapters++;
      }
    }
  }
}

/**
 * The pending file after an import run, given the file as it stood before.
 *
 * Pure because it is a decision, not I/O: what happens to an answer you
 * already gave when the import is run again. Getting it wrong is silent —
 * the state patches are idempotent, so nothing looks broken; you just find
 * /import asking every ambiguous key a second time, with no record of which
 * requisition you picked the first time.
 *
 * Three rules:
 *   1. An existing answer always wins, including over a fresh fan-out stamp,
 *      so a second run rewrites no timestamps and the git diff stays empty.
 *   2. A fan-out is recorded AS an answer, not omitted — `changes.jsonl` has
 *      the job.status lines, and this is what says they came from one
 *      ambiguous key resolved to all of its candidates.
 *   3. Nothing is ever dropped. A key that has left the harvest keeps its
 *      answer, because the file is the permanent record of what the
 *      migration could not place.
 */
export function mergePending({
  previous,
  plan,
  stamp,
}: {
  previous: readonly PendingRecord[];
  plan: ImportPlan;
  /** ISO timestamp for fan-outs resolved on THIS run. */
  stamp: string;
}): PendingRecord[] {
  const answers = new Map(
    previous
      .filter((i) => i.resolvedAt !== null)
      .map((i) => [i.oldKey, { resolvedAt: i.resolvedAt, resolvedTo: i.resolvedTo }])
  );

  const fresh: PendingRecord[] = [
    ...plan.jobs.ambiguous.map((b) => ({
      kind: "ambiguous" as const,
      oldKey: b.legacyKey,
      record: b.record,
      candidates: b.ids,
      resolvedAt: null,
      resolvedTo: null,
    })),
    ...plan.jobs.unmatched.map((b) => ({
      kind: "unmatched" as const,
      oldKey: b.legacyKey,
      record: b.record,
      candidates: [],
      resolvedAt: null,
      resolvedTo: null,
    })),
    ...plan.jobs.fannedOut.map((b) => ({
      kind: "ambiguous" as const,
      oldKey: b.legacyKey,
      record: b.record,
      candidates: b.ids,
      resolvedAt: stamp,
      resolvedTo: b.ids,
    })),
  ];

  const merged = fresh.map((item) => {
    const kept = answers.get(item.oldKey);
    return kept ? { ...item, ...kept } : item;
  });

  const seen = new Set(merged.map((i) => i.oldKey));
  return [...merged, ...previous.filter((i) => !seen.has(i.oldKey))];
}
