import { copyFile, mkdir, readFile, readdir, stat, unlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import { writeFileAtomic } from "./atomic";
import {
  appendChanges,
  buildRef,
  defaultJobLookup,
  isStateTarget,
  maxSeq,
  readChanges,
  sealChange,
  type Actor,
  type ChangeRecord,
  type JobLookup,
} from "./changes";
import { StateCorruptError } from "./errors";
import { withLock } from "./lock";
import { BACKUP_DIR, CHANGES_PATH, STATE_PATH } from "./paths";
import { applyPatch, setPath, type Patch } from "./patch";
import { DEFAULT_STATE, StateSchema, formatIssues, type State } from "./schema";

/**
 * The read/write path. The snapshot is a cache; the log is the database.
 *
 * `replay(DEFAULT_STATE, readChanges())` deep-equals `readState()`, which is
 * what turns "never silently lose progress" from a promise into an assertion.
 */

const MEMO_KEY = Symbol.for("legible.db.state");
const BACKUPS_KEPT = 10;

/** `stat().mtimeMs` is always >= 0, so this can never collide with a real file. */
const NO_FILE_MTIME = -1;

type Memo = { state: State | null; mtimeMs: number; integrityChecked: boolean };

/** Pinned to globalThis for the same reason the lock queue is — see lock.ts. */
function memo(): Memo {
  const g = globalThis as unknown as Record<symbol, Memo | undefined>;
  let m = g[MEMO_KEY];
  if (!m) {
    m = { state: null, mtimeMs: NO_FILE_MTIME, integrityChecked: false };
    g[MEMO_KEY] = m;
  }
  return m;
}

/** Drop the cached snapshot. Tests use this; nothing in the app should need it. */
export function resetMemo(): void {
  const m = memo();
  m.state = null;
  m.mtimeMs = NO_FILE_MTIME;
  m.integrityChecked = false;
}

/**
 * `mtimeMs`, or `NO_FILE_MTIME` for "the file does not exist" — the same
 * ENOENT-means-default rule `readStateFresh` applies, so a missing file is
 * one stable value rather than an error the memo would have to swallow.
 */
async function currentMtime(path: string): Promise<number> {
  try {
    return (await stat(path)).mtimeMs;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return NO_FILE_MTIME;
    throw e;
  }
}

/* ─ the read path ───────────────────────────────────────────────────────── */

/**
 * Read and validate the snapshot, ignoring the memo.
 *
 * The hole this closes is the one the prototype fell into four times over
 * (`jobs.html:1068`, `dashboard.html:2662`, `social.html:811`):
 *
 *     try { return JSON.parse(await readFile(p)) } catch { return DEFAULT }
 *
 * That turns one bad byte into zero progress, and the next write persists the
 * emptiness. Here **ENOENT is the only legal empty**. Every other failure —
 * EACCES, EISDIR, EIO, bad JSON, a schema violation — throws, and a throw can
 * never reach a write because every write reads first.
 */
export async function readStateFresh(path: string = STATE_PATH): Promise<State> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return DEFAULT_STATE;
    // NOT a StateCorruptError: a permissions or IO problem needs a different
    // fix from a corrupt file, and collapsing them would send you to the
    // backups when the file is fine and the mode bits are not.
    throw e;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    throw new StateCorruptError(path, [`not valid JSON: ${(e as Error).message}`], e);
  }

  const result = StateSchema.safeParse(parsed);
  if (!result.success) throw new StateCorruptError(path, formatIssues(result.error));
  return result.data;
}

/**
 * Read through the process memo. Returns the cached snapshot as long as
 * `state.json`'s mtime hasn't moved since the last read.
 *
 * A same-process write updates the memo directly (see `applyPatches`, step
 * 8: "read-your-writes"), so the mtime check below is normally a hit on the
 * very next call. It earns its keep on the write that happens WITHOUT this
 * process — `scripts/import-localstorage.ts`, `scripts/replay.ts --write`,
 * or a second `next dev` — which is invisible to `memo().state` because
 * nothing in this process ever touched it (bug #124: a dev server started
 * before running the importer kept reporting `seq 0` from `/api/state/seq`
 * forever, which is precisely the staleness that endpoint's own comment
 * says `force-dynamic` prevents — it doesn't; `force-dynamic` only defeats
 * Next's route cache, not this module-level memo). One `stat()` per call is
 * the same cost `harvest.ts` already pays checking `meta.json`.
 */
export async function readState(path: string = STATE_PATH): Promise<State> {
  const m = memo();
  const mtimeMs = await currentMtime(path);
  if (m.state && mtimeMs === m.mtimeMs) return m.state;
  const state = await readStateFresh(path);
  m.state = state;
  m.mtimeMs = mtimeMs;
  return state;
}

/* ─ replay ──────────────────────────────────────────────────────────────── */

/**
 * Rebuild state from the log. **Pure.**
 *
 * This works only because of the constraint chosen back in 1b: `target`
 * addresses a container ENTRY and `to` carries the whole new value, never a
 * diff. So replaying is `setPath` down the file, with no need to re-run the
 * reducer or know what a `Patch` meant. A field-level log would need the
 * reducer, and would therefore break whenever the reducer changed.
 */
export function replay(base: State, records: readonly ChangeRecord[]): State {
  let state = base;
  for (const record of records) {
    // `pending/…` markers are audit-only and address no container.
    if (isStateTarget(record.target)) {
      state = setPath(state, record.target, record.to);
    }
  }
  const last = records.at(-1);
  if (!last) return state;
  return { ...state, seq: last.seq, updatedAt: last.ts };
}

/**
 * Deep value equality, independent of key order.
 *
 * `JSON.stringify(a) === JSON.stringify(b)` is the obvious comparison and it
 * is WRONG here: `replay` rebuilds by spreading, which puts `seq` and
 * `updatedAt` last, while a snapshot written from the schema has them near the
 * front. The two states are identical and stringify differently.
 *
 * That mattered in practice — the predev gate reported "the log rebuilds to
 * seq 3, the snapshot is at seq 3" and exited non-zero on a healthy database.
 * A gate that fails when nothing is wrong is a gate you learn to skip.
 */
export function sameState(a: unknown, b: unknown): boolean {
  return canonical(a) === canonical(b);
}

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
}

/* ─ integrity ───────────────────────────────────────────────────────────── */

export type IntegrityResult =
  | { status: "ok"; seq: number }
  | { status: "healed"; from: number; to: number; replayed: number };

/**
 * Reconcile the log against the snapshot. Runs once per process.
 *
 * Three cases, and only the middle one is interesting:
 *
 * - `maxLogSeq === state.seq` — the common case, nothing to do.
 * - `maxLogSeq > state.seq` — the process died between the append and the
 *   rename. **This is the payoff for logging first**: every record carries its
 *   whole `to`, so the tail replays onto the snapshot with no ambiguity, and
 *   recovery is automatic rather than a support question.
 * - `maxLogSeq < state.seq` — the snapshot is ahead of the log, which cannot
 *   happen by writing in this order. The log was truncated or hand-edited, so
 *   the audit trail no longer explains the state. Refuse to write.
 */
export async function checkIntegrity(options: {
  statePath?: string;
  changesPath?: string;
} = {}): Promise<IntegrityResult> {
  const statePath = options.statePath ?? STATE_PATH;
  const changesPath = options.changesPath ?? CHANGES_PATH;

  const state = await readStateFresh(statePath);
  const { records } = await readChanges(changesPath);
  const logSeq = maxSeq(records);

  if (logSeq === state.seq) {
    memo().integrityChecked = true;
    return { status: "ok", seq: state.seq };
  }

  if (logSeq < state.seq) {
    throw new StateCorruptError(changesPath, [
      `the log stops at seq ${logSeq} but state.json claims seq ${state.seq}`,
      "Writes append to the log before the snapshot, so the log can only ever be ahead.",
      "That means log lines were removed. Refusing to write, because the audit trail no",
      `longer explains the state. A backup of each recent snapshot is in ${BACKUP_DIR}.`,
    ]);
  }

  const tail = records.filter((r) => r.seq > state.seq);
  const healed = replay(state, tail);

  const result = StateSchema.safeParse(healed);
  if (!result.success) {
    throw new StateCorruptError(changesPath, [
      `replaying ${tail.length} record(s) produced state that fails the schema`,
      ...formatIssues(result.error),
    ]);
  }

  console.warn(
    `[legible] snapshot was behind the log (${state.seq} -> ${logSeq}); ` +
      `replayed ${tail.length} record(s) to heal it.`
  );
  await writeFileAtomic(statePath, JSON.stringify(result.data, null, 2));

  const m = memo();
  m.state = result.data;
  m.mtimeMs = await currentMtime(statePath);
  m.integrityChecked = true;
  return { status: "healed", from: state.seq, to: logSeq, replayed: tail.length };
}

/* ─ backups ─────────────────────────────────────────────────────────────── */

/**
 * Copy the current snapshot aside, newest 10 kept. Best-effort by design.
 *
 * The directory is derived from the snapshot's own path, NOT from the
 * module-level `BACKUP_DIR`. Taking the constant made the backup location
 * ignore the `statePath` option, so a caller writing to one database silently
 * filed its backups against another — which is what the tests, pointed at a
 * tmpdir, revealed by littering the real `database/.backups`.
 */
async function backup(statePath: string, seq: number): Promise<void> {
  const backupDir = join(dirname(statePath), ".backups");
  try {
    await mkdir(backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    await copyFile(statePath, join(backupDir, `state.${String(seq).padStart(6, "0")}.${stamp}.json`));

    const kept = (await readdir(backupDir)).filter((f) => f.startsWith("state.")).sort();
    for (const old of kept.slice(0, Math.max(0, kept.length - BACKUPS_KEPT))) {
      await unlink(join(backupDir, old)).catch(() => {});
    }
  } catch (e) {
    // A failed backup must not block a write. The log is the real safety net;
    // this is a convenience for eyeballing yesterday's file.
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn(`[legible] could not back up the snapshot: ${String(e)}`);
    }
  }
}

/* ─ the write path ──────────────────────────────────────────────────────── */

export type ApplyOptions = {
  actor?: Actor;
  /** Injected clock, so a test can pin `updatedAt` and the `applied` stamp. */
  now?: string;
  jobs?: JobLookup;
  statePath?: string;
  changesPath?: string;
  lockPath?: string;
};

/**
 * Apply patches, log them, snapshot the result. The only mutation entry point.
 *
 * Order is the whole design. The log is appended and fsynced BEFORE the
 * snapshot is renamed into place, so the only reachable inconsistency is
 * "log ahead of snapshot" — which `checkIntegrity` repairs automatically. The
 * reverse order would produce "snapshot ahead of log", which is unrepairable
 * because the missing records are simply gone.
 *
 * Every patch consumes a `seq` and writes a line, including one that changed
 * nothing. `seq` counts patches applied, so it stays equal to the number of
 * records in the log — the equality `checkIntegrity` is built on.
 */
export async function applyPatches(
  patches: Patch[],
  options: ApplyOptions = {}
): Promise<State> {
  const statePath = options.statePath ?? STATE_PATH;
  const changesPath = options.changesPath ?? CHANGES_PATH;
  const actor: Actor = options.actor ?? "ui";
  const now = options.now ?? new Date().toISOString();
  const jobs = options.jobs ?? (await defaultJobLookup());

  if (patches.length === 0) return readState(statePath);

  return withLock(
    async () => {
      // 1. Fresh from disk, never the memo: another process may have written
      //    since we last looked, and the memo would silently overwrite it.
      const current = await readStateFresh(statePath);

      // 2-3. The reducer is pure, so this whole loop is replayable.
      let next = current;
      const records: ChangeRecord[] = [];

      for (const patch of patches) {
        const before = next;
        const result = applyPatch(before, patch, {
          now,
          ref: (target) => buildRef(target, { jobs, state: before }),
        });
        next = result.next;

        // Prefer a label resolved against the state where the entry EXISTS:
        // after the patch for a create, before it for a delete. Otherwise
        // deleting an idea would log `(idea mine_x)` instead of its title.
        let ref = buildRef(result.change.target, { jobs, state: next });
        if (ref.startsWith("(")) {
          ref = buildRef(result.change.target, { jobs, state: before });
        }

        records.push(sealChange({ ...result.change, ref }, current.seq + records.length + 1, actor));
      }

      next = { ...next, seq: current.seq + patches.length, updatedAt: now };

      // 4. Validate on the way OUT as well as in. A reducer bug that produces
      //    an invalid record should fail here, while the old file is still the
      //    one on disk, rather than being discovered on the next read when the
      //    good copy is already gone.
      const result = StateSchema.safeParse(next);
      if (!result.success) {
        throw new StateCorruptError(
          statePath,
          [
            "refusing to persist state this process just produced — a reducer bug:",
            ...formatIssues(result.error),
          ]
        );
      }

      // 5-7.
      await mkdir(dirname(statePath), { recursive: true });
      await backup(statePath, current.seq);
      await appendChanges(records, changesPath);
      await writeFileAtomic(statePath, JSON.stringify(result.data, null, 2));

      // 8. Read-your-writes. `mtimeMs` is recorded too, not just `state` —
      // otherwise the very next `readState()` in THIS process would see its
      // own memo's mtime disagree with the file it just wrote and redo the
      // read for no reason.
      const m = memo();
      m.state = result.data;
      m.mtimeMs = await currentMtime(statePath);
      return result.data;
    },
    { lockPath: options.lockPath }
  );
}
