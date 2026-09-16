/**
 * Three named failures, so callers can distinguish "no progress yet" from
 * "progress exists and is unreadable" — a distinction the prototype did not
 * make, and the reason it could silently reset.
 *
 * `analysis/jobs.html:1068`, `dashboard.html:2662` and `social.html:811` all
 * wrap their read in `try { JSON.parse(...) } catch { return DEFAULT }`. One
 * bad byte became zero progress, and the next write persisted the emptiness.
 * The rule that replaces it: ENOENT returns the default, every other error
 * throws, and a throw can never reach a write because every write reads first.
 */

/** A file we were told exists could not be parsed, or failed its schema. */
export class StateCorruptError extends Error {
  readonly name = "StateCorruptError";
  /** Where the unreadable bytes are, so the message can name a real file. */
  readonly path: string;
  /** zod issues, or the parse error. Rendered as a list by the error screen. */
  readonly issues: readonly string[];

  constructor(path: string, issues: readonly string[], cause?: unknown) {
    super(
      `state at ${path} is unreadable and was NOT overwritten:\n` +
        issues.map((i) => `  - ${i}`).join("\n")
    );
    this.path = path;
    this.issues = issues;
    if (cause !== undefined) this.cause = cause;
  }
}

/**
 * The lockfile could not be acquired inside the timeout.
 *
 * This throws rather than writing anyway. Writing anyway is the whole class of
 * bug the lock exists to prevent, so a timeout that degrades into an unlocked
 * write is worse than no lock at all — it would be silent.
 */
export class LockTimeoutError extends Error {
  readonly name = "LockTimeoutError";
  readonly path: string;
  readonly waitedMs: number;
  /** Whoever holds it, when the lockfile was readable. */
  readonly heldByPid: number | null;

  constructor(path: string, waitedMs: number, heldByPid: number | null = null) {
    super(
      `could not acquire ${path} after ${waitedMs}ms` +
        (heldByPid === null ? "" : ` (held by pid ${heldByPid})`) +
        " — refusing to write unlocked"
    );
    this.path = path;
    this.waitedMs = waitedMs;
    this.heldByPid = heldByPid;
  }
}

/**
 * `database/harvest/` is missing or incomplete — the Python importer has not
 * run, or ran halfway. Distinct from `StateCorruptError` because it is
 * *recoverable by a command* (`pnpm refresh`), so the UI can say so.
 */
export class HarvestUnavailableError extends Error {
  readonly name = "HarvestUnavailableError";
  readonly path: string;

  constructor(path: string, detail?: string) {
    super(
      `harvest data unavailable at ${path}${detail ? `: ${detail}` : ""} — run \`pnpm refresh\``
    );
    this.path = path;
  }
}
