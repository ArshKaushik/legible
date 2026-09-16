import { AsyncLocalStorage } from "node:async_hooks";
import { mkdir, open, readFile, stat, unlink } from "node:fs/promises";
import { dirname } from "node:path";
import { LockTimeoutError } from "./errors";
import { LOCK_PATH } from "./paths";

/**
 * Two tiers, both required. Either alone passes most tests and loses data.
 *
 * Tier 1 serialises writers inside one process; tier 2 serialises processes.
 * The classic mistake is shipping only tier 1 — it passes every single-process
 * test, including a 200-way `Promise.all`, and fails the only test that
 * matters, which is a second `pnpm dev` or the import script in another
 * terminal.
 */

const QUEUE_KEY = Symbol.for("legible.db.queue");

/** How long to wait for another process before giving up. */
export const DEFAULT_TIMEOUT_MS = 5_000;
/** A lockfile older than this is presumed abandoned by a killed process. */
export const STALE_MS = 30_000;
const RETRY_MS = 20;

type LockFile = { pid: number; token: string; startedAt: string };
type Held = { path: string; token: string };
type Holder = { queue: Promise<void> };

/* ─ tier 1: a globalThis-pinned serial queue ─────────────────────────────── */

/**
 * Pinned to `globalThis` under a `Symbol.for` key, NOT a module-level `let`.
 *
 * `next dev` does not give you one instance of a module. Turbopack compiles
 * server code into separate `rsc`, `ssr` and `app-route` layers, so a module
 * imported from both a page and a route handler is evaluated twice; HMR
 * re-evaluates modules while an in-flight write from the previous generation
 * is still running; middleware is a different runtime again. A module-level
 * `let queue` therefore becomes several independent queues that each believe
 * they are the only one — a mutex that silently is not.
 *
 * `globalThis` is one object per process, shared across bundle layers, and it
 * survives HMR because HMR replaces modules, not the global.
 */
function holder(): Holder {
  const g = globalThis as unknown as Record<symbol, Holder | undefined>;
  let h = g[QUEUE_KEY];
  if (!h) {
    h = { queue: Promise.resolve() };
    g[QUEUE_KEY] = h;
  }
  return h;
}

/**
 * Run `fn` after everything already queued, whether or not those succeeded.
 *
 * The failure to avoid: one rejected write wedging every later write in the
 * process, so the app silently stops saving with no error at the call site
 * that broke it.
 *
 * Two handlers guard against that, and mutation-testing showed they are
 * INDIVIDUALLY REDUNDANT — removing either one alone still does not wedge:
 *
 * - drop `prev.then(fn, fn)`'s second argument and the tail below still
 *   normalises the rejection, so the next `prev` is resolved;
 * - drop the tail's second argument and `prev.then(fn, fn)` still runs `fn`
 *   on a rejected predecessor.
 *
 * Remove BOTH and it wedges immediately. They are kept together anyway,
 * because each then holds on its own terms rather than by depending on the
 * other line staying as it is — and because the tail's handler additionally
 * keeps a rejected promise off `globalThis`, which would otherwise surface as
 * an unhandled rejection unrelated to whoever actually failed.
 *
 * (The phase spec says "both `.then(ok, err)` pairs matter". For wedging that
 * is not literally true; for the unhandled rejection, the tail's does.)
 */
export function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const h = holder();
  const result = h.queue.then(fn, fn);
  h.queue = result.then(
    () => undefined,
    () => undefined
  );
  return result;
}

/* ─ re-entrancy ──────────────────────────────────────────────────────────── */

/**
 * Tier 1 has no timeout, so calling `withLock` from inside `withLock` would
 * queue the inner call behind the outer one, which cannot finish until the
 * inner one does: a permanent, silent hang with no error and no stack.
 *
 * `AsyncLocalStorage` propagates through the awaits inside the critical
 * section, so the nested call can be turned into an immediate, legible throw.
 * Not in the spec; added because a deadlock is the single worst failure mode
 * to debug in a local app that looks like it merely stopped responding.
 */
const inCriticalSection = new AsyncLocalStorage<true>();

/* ─ tier 2: an O_EXCL lockfile ───────────────────────────────────────────── */

let tokenSeq = 0;

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    // EPERM means the process exists but belongs to another user — alive.
    // Only ESRCH means there is no such process.
    return (e as NodeJS.ErrnoException).code !== "ESRCH";
  }
}

async function readLockFile(path: string): Promise<LockFile | null> {
  try {
    const raw = await readFile(path, "utf8");
    const parsed = JSON.parse(raw) as LockFile;
    return typeof parsed?.pid === "number" ? parsed : null;
  } catch {
    // Missing, or caught mid-write before the holder flushed. Either way we
    // cannot identify the holder; the mtime check below still applies.
    return null;
  }
}

async function ageMs(path: string): Promise<number | null> {
  try {
    return Date.now() - (await stat(path)).mtimeMs;
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function acquire(path: string, timeoutMs: number): Promise<Held> {
  const token = `${process.pid}.${Date.now()}.${tokenSeq++}`;
  const startedAt = Date.now();
  let stolen = false;
  let lastHolder: number | null = null;

  await mkdir(dirname(path), { recursive: true });

  for (;;) {
    try {
      const fh = await open(path, "wx", 0o600);
      try {
        await fh.writeFile(
          JSON.stringify({ pid: process.pid, token, startedAt: new Date().toISOString() })
        );
        await fh.sync();
      } finally {
        await fh.close();
      }
      return { path, token };
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }

    const info = await readLockFile(path);
    lastHolder = info?.pid ?? lastHolder;

    const dead = info !== null && !isAlive(info.pid);
    const age = await ageMs(path);
    const abandoned = age !== null && age > STALE_MS;

    // Steal at most once per acquisition. A steal loop would let two writers
    // take turns deleting each other's lockfile forever.
    if ((dead || abandoned) && !stolen) {
      console.warn(
        `[legible] removing ${dead ? "dead" : "stale"} lock at ${path}` +
          (info ? ` (pid ${info.pid}` : " (unreadable") +
          (age !== null ? `, ${Math.round(age / 1000)}s old)` : ")")
      );
      await unlink(path).catch(() => {});
      stolen = true;
      continue;
    }

    if (Date.now() - startedAt >= timeoutMs) {
      // Throw rather than write unlocked. A timeout that degrades into an
      // unguarded write is worse than no lock, because it is silent.
      throw new LockTimeoutError(path, Date.now() - startedAt, lastHolder);
    }

    await sleep(RETRY_MS + Math.floor(Math.random() * RETRY_MS));
  }
}

/**
 * Release, but only what we actually still hold.
 *
 * If the critical section outran `STALE_MS` another process may have judged us
 * abandoned and taken the lock. Unlinking blindly would then delete THEIR
 * lockfile and let a third writer in alongside them. Comparing the token turns
 * that from silent corruption into a warning.
 */
async function release(held: Held): Promise<void> {
  const info = await readLockFile(held.path);
  if (info === null) {
    console.warn(`[legible] lock at ${held.path} vanished before release`);
    return;
  }
  if (info.token !== held.token) {
    console.warn(
      `[legible] lock at ${held.path} is now held by pid ${info.pid}; not removing it`
    );
    return;
  }
  await unlink(held.path).catch(() => {});
}

/* ─ the public API ───────────────────────────────────────────────────────── */

export type LockOptions = {
  lockPath?: string;
  timeoutMs?: number;
};

/**
 * Run `fn` with both tiers held. Not re-entrant — see `inCriticalSection`.
 *
 * On timeout this throws `LockTimeoutError` carrying the holder's pid, so the
 * error names the other terminal window rather than saying "busy".
 */
export async function withLock<T>(
  fn: () => Promise<T>,
  options: LockOptions = {}
): Promise<T> {
  if (inCriticalSection.getStore()) {
    throw new Error(
      "withLock is not re-entrant: this call is already inside a critical section. " +
        "Tier 1 is a serial queue, so the inner call would wait for the outer one to " +
        "finish and the outer one would wait for the inner — a permanent hang. " +
        "Pass the work into the existing withLock instead of nesting a second one."
    );
  }

  const lockPath = options.lockPath ?? LOCK_PATH;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  return enqueue(async () => {
    const held = await acquire(lockPath, timeoutMs);
    try {
      return await inCriticalSection.run(true, fn);
    } finally {
      await release(held);
    }
  });
}

/** Whether this async context is already inside a critical section. */
export function isLocked(): boolean {
  return inCriticalSection.getStore() === true;
}
