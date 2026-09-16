import type { JobStatus } from "@/lib/statuses";
import type { JobRecord, State } from "./schema";

/**
 * PURE. No `fs`, no clock, no randomness, no imports that reach any of them.
 *
 * This is where every semantic bug will live, so it is isolated from the
 * filesystem and tested without one. It is also the module the client imports
 * for optimistic updates, which is the real reason it must stay pure: the
 * browser and the server run this exact function, so an optimistic update and
 * the persisted result cannot diverge. A `Date.now()` in here would make them
 * disagree by a round-trip.
 *
 * `pnpm run audit` is not what guards that; `patch.test.ts` and a grep in the
 * phase verify step are.
 */

/* ─ the patch union ─────────────────────────────────────────────────────── */

/**
 * Every patch carries an ABSOLUTE value — `set`, never `toggle`.
 *
 * Toggles are not idempotent, so two concurrent ones serialise into the wrong
 * answer: both read "off", both write "on", and one of your clicks silently
 * did nothing. The client computes the desired value from the state it
 * rendered, which removes most of the concurrency problem before the lock in
 * 1c ever runs.
 */
export type Patch =
  | { kind: "job.status"; id: string; status: JobStatus | null }
  | { kind: "job.applied"; id: string; date: string | null }
  | { kind: "job.note"; id: string; note: string }
  | { kind: "move.set"; id: string; done: boolean }
  | { kind: "check.set"; month: string; value: "pass" | "fail" | null }
  /**
   * `at` exists for the migration and nothing else. The reducer normally
   * stamps today's date on a NEW posted record, which is right for a click
   * but destroys the one fact the field records when importing history —
   * `social.html:824` wrote the date you actually posted. This is the same
   * shape `job.applied` already has alongside `job.status`'s auto-stamp: an
   * explicit date wins, and an EXISTING record is still never rewritten.
   */
  | { kind: "post.set"; id: string; done: boolean; at?: string }
  | { kind: "idea.add"; id: string; title: string; why?: string; li?: string }
  | { kind: "idea.remove"; id: string }
  | { kind: "week.set"; week: string; shipped?: boolean; result?: string }
  | { kind: "chapter.set"; book: string; chapter: number; posted: boolean }
  | { kind: "import.resolve"; oldKey: string; assignTo: string[] };

export type PatchKind = Patch["kind"];

/**
 * One line of `changes.jsonl`.
 *
 * Defined here rather than in `changes.ts` because this module PRODUCES it and
 * `changes.ts` only writes it — and because a type defined next to its
 * producer cannot drift from what the producer actually emits. `changes.ts`
 * imports it with `import type`, so no runtime dependency flows back and this
 * module stays free of `fs`.
 *
 * `target` addresses a CONTAINER ENTRY, never a leaf field. Every path is
 * depth 2 or 3, and every change means "set this whole entry" or "delete it".
 * That single constraint is what makes the replay invariant possible:
 * `replay(DEFAULT_STATE, changes)` deep-equals `readState()`, so the snapshot
 * is a cache and the log is the database.
 */
export type ChangeRecord = {
  /** Equals `state.seq` after this record. Strictly increasing. Set by 1c. */
  seq: number;
  ts: string;
  kind: PatchKind;
  target: string;
  /** Human-readable, resolved at WRITE time so it survives the row's removal. */
  ref: string;
  /** The whole previous value. `null` means absent. */
  from: unknown | null;
  /** The whole new value. `null` means deleted. */
  to: unknown | null;
  actor: "ui" | "import" | "replay";
  pid: number;
};

/** What the reducer can know. `seq`, `actor` and `pid` belong to the writer. */
export type PatchChange = Omit<ChangeRecord, "seq" | "actor" | "pid">;

/**
 * The clock and the ref resolver, injected.
 *
 * `now` is a full ISO timestamp; date-only fields slice it. Injecting rather
 * than reading is what makes the `applied` auto-stamp testable, and what lets
 * `replay` reproduce a historical run exactly.
 */
export type PatchContext = {
  now: string;
  ref: (target: string) => string;
};

/* ─ paths ───────────────────────────────────────────────────────────────── */

const CONTAINERS = [
  "jobs",
  "moves",
  "checks",
  "posted",
  "myIdeas",
  "weeks",
  "chapters",
] as const;

type ContainerName = (typeof CONTAINERS)[number];

function isContainer(v: string): v is ContainerName {
  return (CONTAINERS as readonly string[]).includes(v);
}

/** `hasOwnProperty`, not `in`: `in` walks the prototype, so `"toString" in x` is true. */
function has(o: object, k: string): boolean {
  return Object.prototype.hasOwnProperty.call(o, k);
}

function splitTarget(target: string): [ContainerName, string[]] {
  const seg = target.split("/");
  const [head, ...rest] = seg;
  if (!isContainer(head)) {
    throw new Error(`unknown container in target "${target}"`);
  }
  const wanted = head === "chapters" ? 2 : 1;
  if (rest.length !== wanted || rest.some((s) => s === "")) {
    throw new Error(
      `target "${target}" must have ${wanted + 1} segments, got ${seg.length}`
    );
  }
  return [head, rest];
}

/** The whole value at a container-entry path, or `null` when absent. */
export function getPath(state: State, target: string): unknown | null {
  const [head, rest] = splitTarget(target);
  const container = state[head] as Record<string, unknown>;
  if (head === "chapters") {
    const book = container[rest[0]] as Record<string, unknown> | undefined;
    if (!book || !has(book, rest[1])) return null;
    return book[rest[1]];
  }
  return has(container, rest[0]) ? (container[rest[0]] ?? null) : null;
}

/**
 * Set or delete one container entry, returning a NEW state.
 *
 * `value === null` deletes. Structural sharing throughout: only the spine down
 * to the touched entry is cloned, so an unrelated container keeps reference
 * equality and a memo over it does not invalidate.
 *
 * Returns the input by reference when nothing changed, so callers can detect a
 * no-op with `next === state` rather than a deep compare.
 */
export function setPath(state: State, target: string, value: unknown | null): State {
  const [head, rest] = splitTarget(target);

  if (head === "chapters") {
    const [book, chapter] = rest;
    const current = state.chapters[book] as Record<string, true> | undefined;

    let nextBook: Record<string, true>;
    if (value === null) {
      if (!current || !has(current, chapter)) return state;
      nextBook = { ...current };
      delete nextBook[chapter];
    } else {
      if (current && current[chapter] === value) return state;
      nextBook = { ...(current ?? {}), [chapter]: value as true };
    }

    const chapters = { ...state.chapters };
    // Prune an emptied book rather than leaving `{ noessel: {} }` behind. An
    // empty map is a record that asserts nothing, and replay reproduces the
    // prune deterministically because it runs this same function.
    if (Object.keys(nextBook).length === 0) delete chapters[book];
    else chapters[book] = nextBook;
    return { ...state, chapters };
  }

  const key = rest[0];
  const container = state[head] as Record<string, unknown>;

  if (value === null) {
    if (!has(container, key)) return state;
    const next = { ...container };
    delete next[key];
    return { ...state, [head]: next };
  }

  return { ...state, [head]: { ...container, [key]: value } };
}

/* ─ helpers ─────────────────────────────────────────────────────────────── */

/** Deep equality over JSON values. Used only to detect a no-op patch. */
function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  return ka.every(
    (k) =>
      has(b as object, k) &&
      sameValue((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
  );
}

/** `2026-09-15T18:22:01.145Z` -> `2026-09-15`. */
function dateOf(now: string): string {
  return now.slice(0, 10);
}

/**
 * Drop an undefined-valued key rather than storing it.
 *
 * `JSON.stringify` already omits `undefined`, so leaving one in would make the
 * in-memory state and the round-tripped state differ — and the replay
 * invariant compares exactly those two.
 */
function compact<T extends Record<string, unknown>>(o: T): T {
  const out = {} as Record<string, unknown>;
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = v;
  return out as T;
}

/**
 * Rewrite one job record, deleting the entry when nothing meaningful survives.
 *
 * `updatedAt` alone is not survival: the schema's non-empty refine rejects a
 * record carrying only a timestamp, because a ghost entry inflates every count
 * in the UI while asserting nothing about the role.
 */
function writeJob(
  state: State,
  id: string,
  edit: (record: JobRecord) => JobRecord,
  ctx: PatchContext
): State {
  const current = (state.jobs[id] ?? {}) as JobRecord;
  const edited = compact(edit({ ...current }));

  const meaningful =
    edited.status !== undefined ||
    edited.applied !== undefined ||
    edited.note !== undefined;

  if (!meaningful) return setPath(state, `jobs/${id}`, null);
  return setPath(state, `jobs/${id}`, { ...edited, updatedAt: ctx.now });
}

/* ─ the reducer ─────────────────────────────────────────────────────────── */

/**
 * Apply one patch. Never mutates `state`.
 *
 * Returns the change record alongside the new state so the writer logs exactly
 * what it persisted, rather than re-deriving it and getting a different answer.
 * When the patch changed nothing, `next === state` by reference — the caller
 * decides whether a no-op earns a log line.
 */
export function applyPatch(
  state: State,
  patch: Patch,
  ctx: PatchContext
): { next: State; change: PatchChange } {
  const { target, next } = reduce(state, patch, ctx);

  // import.resolve touches no container, so `from`/`to` come from the patch.
  const isMarker = patch.kind === "import.resolve";
  const from = isMarker ? null : getPath(state, target);
  const to = isMarker
    ? { assignTo: patch.assignTo }
    : getPath(next, target);

  return {
    next: sameValue(from, to) ? state : next,
    change: {
      ts: ctx.now,
      kind: patch.kind,
      target,
      ref: ctx.ref(target),
      from,
      to,
    },
  };
}

function reduce(
  state: State,
  patch: Patch,
  ctx: PatchContext
): { target: string; next: State } {
  switch (patch.kind) {
    case "job.status": {
      const target = `jobs/${patch.id}`;
      const next = writeJob(
        state,
        patch.id,
        (r) => {
          if (patch.status === null) {
            delete r.status;
            return r;
          }
          r.status = patch.status;
          // Stamp the date on the transition to `applied`, but NEVER overwrite
          // one already there — `jobs.html:1181` does the same, and re-picking
          // `applied` after a rejection must not rewrite when you applied.
          if (patch.status === "applied" && r.applied === undefined) {
            r.applied = dateOf(ctx.now);
          }
          return r;
        },
        ctx
      );
      return { target, next };
    }

    case "job.applied": {
      const target = `jobs/${patch.id}`;
      const next = writeJob(
        state,
        patch.id,
        (r) => {
          // Explicit, unlike the auto-stamp: if you type a date, it wins.
          if (patch.date === null) delete r.applied;
          else r.applied = patch.date;
          return r;
        },
        ctx
      );
      return { target, next };
    }

    case "job.note": {
      const target = `jobs/${patch.id}`;
      const next = writeJob(
        state,
        patch.id,
        (r) => {
          // An empty string is not a note, it is a cleared one. The schema
          // requires min(1), so clearing must delete the field.
          if (patch.note.trim() === "") delete r.note;
          else r.note = patch.note;
          return r;
        },
        ctx
      );
      return { target, next };
    }

    case "move.set": {
      const target = `moves/${patch.id}`;
      // Absent means false. Storing `false` makes the map dense for no gain
      // and turns "is it set" into two questions instead of one.
      return { target, next: setPath(state, target, patch.done ? true : null) };
    }

    case "check.set": {
      const target = `checks/${patch.month}`;
      return { target, next: setPath(state, target, patch.value) };
    }

    case "post.set": {
      const target = `posted/${patch.id}`;
      if (!patch.done) return { target, next: setPath(state, target, null) };
      // Preserve an existing date, exactly as `social.html:824` does
      // (`state.done[id] = state.done[id] || { at: today }`). Re-marking
      // something posted must not rewrite when you posted it.
      const current = state.posted[patch.id];
      return {
        target,
        // `patch.at` only ever applies to a NEW record — an existing one is
        // preserved either way, so an import cannot rewrite a date you set
        // by hand, and a click cannot rewrite an imported one.
        next: setPath(state, target, current ?? { at: patch.at ?? dateOf(ctx.now) }),
      };
    }

    case "idea.add": {
      const target = `myIdeas/${patch.id}`;
      // The id is client-generated, so a retry after a flaky response is a
      // no-op rather than a duplicate. Returning the existing record unchanged
      // also preserves its createdAt and order, which a re-create would reset.
      if (has(state.myIdeas, patch.id)) return { target, next: state };

      // `order` is derived from the state, not a counter, so replay produces
      // the same number. A map has no inherent order, which is why this field
      // has to exist at all.
      const highest = Object.values(state.myIdeas).reduce(
        (max, i) => Math.max(max, i.order),
        0
      );
      return {
        target,
        next: setPath(
          state,
          target,
          compact({
            title: patch.title,
            createdAt: ctx.now,
            order: highest + 1,
            why: patch.why,
            li: patch.li,
          })
        ),
      };
    }

    case "idea.remove": {
      const target = `myIdeas/${patch.id}`;
      return { target, next: setPath(state, target, null) };
    }

    case "week.set": {
      const target = `weeks/${patch.week}`;
      const current = state.weeks[patch.week] ?? {};
      const merged = compact({
        ...current,
        // `false` and `""` clear rather than store, same rule as moves/notes.
        shipped: patch.shipped === false ? undefined : (patch.shipped ?? current.shipped),
        result:
          patch.result === undefined
            ? current.result
            : patch.result.trim() === ""
              ? undefined
              : patch.result,
      });
      const empty = merged.shipped === undefined && merged.result === undefined;
      return { target, next: setPath(state, target, empty ? null : merged) };
    }

    case "chapter.set": {
      const target = `chapters/${patch.book}/${patch.chapter}`;
      return { target, next: setPath(state, target, patch.posted ? true : null) };
    }

    case "import.resolve": {
      // A state no-op that exists purely to leave an auditable line: which
      // candidate you picked for an ambiguous legacy key. The job records
      // themselves arrive as ordinary job.* patches in the same batch, so the
      // replay invariant is untouched — this contributes nothing to state.
      return { target: `pending/${patch.oldKey}`, next: state };
    }
  }
}
