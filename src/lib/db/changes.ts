import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { appendLineDurable } from "./atomic";
import { StateCorruptError } from "./errors";
import { CHANGES_PATH, HARVEST_DIR } from "./paths";
import type { ChangeRecord, PatchChange } from "./patch";
import type { State } from "./schema";

/**
 * The append-only log: one JSON record per line, `\n`-terminated, with no
 * wrapping array. That shape is deliberate — `tail -f changes.jsonl | jq .`
 * works on a live file, and a torn final line costs one record rather than
 * making the whole document unparseable, which is what a JSON array would do.
 *
 * `ChangeRecord` itself is declared in `patch.ts`, next to the reducer that
 * produces it, so the type cannot drift from what is actually emitted. This
 * module re-exports it because this is where it is written and read.
 */
export type { ChangeRecord, PatchChange } from "./patch";

export type Actor = ChangeRecord["actor"];

/* ─ refs ────────────────────────────────────────────────────────────────── */

/**
 * The minimum a job row needs to be nameable. Deliberately not `JobRow`: this
 * module must not import `@/server/harvest`, which begins `import
 * "server-only"` and pulls in React's `cache`. Either would make
 * `scripts/replay.ts` and these tests throw outside a React server context,
 * and recovery tooling that only runs inside the framework is not recovery
 * tooling.
 */
export type JobLike = { co: string; t: string; loc?: string | null };
export type JobLookup = (id: string) => JobLike | undefined;

const LOOKUP_KEY = Symbol.for("legible.db.jobLookup");

/**
 * Read the harvest index directly, once per process.
 *
 * This duplicates a read that `server/harvest.ts` also does. That is the price
 * of not importing it, and it is one 500KB read behind a `globalThis` memo —
 * cheaper than making the log unreadable from a plain `node` script.
 */
export async function defaultJobLookup(): Promise<JobLookup> {
  const g = globalThis as unknown as Record<symbol, JobLookup | undefined>;
  const memo = g[LOOKUP_KEY];
  if (memo) return memo;

  let index: Map<string, JobLike>;
  try {
    const raw = await readFile(join(HARVEST_DIR, "jobs.json"), "utf8");
    const parsed = JSON.parse(raw) as { jobs: JobLike[] } & { id?: string };
    const rows = (parsed.jobs ?? []) as (JobLike & { id: string })[];
    index = new Map(rows.map((j) => [j.id, j]));
    // New Grad 2027 cards with their own status (`lib/newgrad.ts`) are named
    // after the company. Kept inline: this module must stay importable from
    // plain node scripts, and the id rule is one line.
    try {
      const cards = JSON.parse(
        await readFile(join(HARVEST_DIR, "newgrad.json"), "utf8")
      ) as { company: string; benchmark_req?: string | null }[];
      for (const c of cards) {
        const slug = c.company.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
        const req = c.benchmark_req?.replace(/\s*\([^)]*\)\s*$/, "").trim();
        index.set(`newgrad_${slug || "unnamed"}`, { co: c.company, t: req || "New grad program" });
      }
    } catch {
      // No new-grad research on disk: those refs fall back like any other.
    }
  } catch {
    // No harvest yet, or an unreadable one. A ref is a convenience; refusing
    // to write because a LABEL could not be resolved would be the tail
    // wagging the dog.
    index = new Map();
  }

  const lookup: JobLookup = (id) => index.get(id);
  g[LOOKUP_KEY] = lookup;
  return lookup;
}

/**
 * A human-readable label for a container-entry path, resolved at WRITE time
 * and then frozen into the record.
 *
 * Resolving at write time is the whole point: six months from now the req is
 * gone from the harvest and a fresh lookup returns `(missing job …)`, but the
 * line still reads `Oscar — Product Designer, ICHRA — New York`. The log stays
 * legible for longer than the data it describes.
 */
export function buildRef(
  target: string,
  ctx: { jobs?: JobLookup; state?: State } = {}
): string {
  const [head, a, b] = target.split("/");

  switch (head) {
    case "jobs": {
      const job = ctx.jobs?.(a);
      if (!job) return `(missing job ${a})`;
      return [job.co, job.t, job.loc].filter(Boolean).join(" — ");
    }
    case "myIdeas": {
      const title = ctx.state?.myIdeas?.[a]?.title;
      return title ? `your idea — ${title}` : `(idea ${a})`;
    }
    case "moves":
      return `plan move ${a}`;
    case "checks":
      return `monthly check ${a}`;
    // The social dashboard's idea titles are hand-authored content that lands
    // in phase 2; until then the id is the most honest label available.
    case "posted":
      return `posted idea ${a}`;
    case "weeks":
      return `week ${a}`;
    case "chapters":
      return `${a}, chapter ${b}`;
    case "pending":
      return `unresolved legacy key "${target.slice("pending/".length)}"`;
    default:
      return target;
  }
}

/** True when `target` addresses real state, rather than an audit-only marker. */
export function isStateTarget(target: string): boolean {
  return !target.startsWith("pending/");
}

/* ─ writing ─────────────────────────────────────────────────────────────── */

/** Stamp a reducer's change with the fields only the writer knows. */
export function sealChange(
  change: PatchChange,
  seq: number,
  actor: Actor
): ChangeRecord {
  return {
    seq,
    ts: change.ts,
    kind: change.kind,
    target: change.target,
    ref: change.ref,
    from: change.from,
    to: change.to,
    actor,
    pid: process.pid,
  };
}

/**
 * Append records in `seq` order, each fsynced before the next is attempted.
 *
 * Sequential rather than `Promise.all`: concurrent appends would land in an
 * arbitrary order, and `seq` ascending down the file is what lets recovery
 * read the tail without sorting a file that may be larger than memory.
 */
export async function appendChanges(
  records: ChangeRecord[],
  path: string = CHANGES_PATH
): Promise<void> {
  for (const record of records) {
    await appendLineDurable(path, JSON.stringify(record));
  }
}

/* ─ reading ─────────────────────────────────────────────────────────────── */

export type ReadChangesResult = {
  records: ChangeRecord[];
  /** A partial final line from a process killed mid-append. Dropped, not fatal. */
  tornTail: boolean;
};

/**
 * Read the whole log.
 *
 * A malformed line anywhere but the end is corruption and throws. A malformed
 * line AT the end of a file that does not end in `\n` is the signature of a
 * process killed partway through its append: `fsync` makes each line durable,
 * but nothing makes a single `write` survive a power loss halfway. That one
 * record is dropped with a warning, because the alternative — refusing to read
 * the log at all — throws away every record before it too.
 */
export async function readChanges(
  path: string = CHANGES_PATH
): Promise<ReadChangesResult> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") {
      return { records: [], tornTail: false };
    }
    throw e;
  }

  if (raw === "") return { records: [], tornTail: false };

  const endsClean = raw.endsWith("\n");
  const lines = raw.split("\n");
  if (endsClean) lines.pop(); // the empty string after the final newline

  const records: ChangeRecord[] = [];
  let tornTail = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line === "") continue;
    try {
      records.push(JSON.parse(line) as ChangeRecord);
    } catch (e) {
      const isLast = i === lines.length - 1;
      if (isLast && !endsClean) {
        console.warn(
          `[legible] dropping a torn final line in ${path} — a write was ` +
            "interrupted. Every earlier record is intact."
        );
        tornTail = true;
        continue;
      }
      throw new StateCorruptError(
        path,
        [`line ${i + 1} is not valid JSON: ${(e as Error).message}`],
        e
      );
    }
  }

  return { records, tornTail };
}

/** The highest `seq` in the log, or 0 when it is empty. */
export function maxSeq(records: readonly ChangeRecord[]): number {
  return records.reduce((max, r) => Math.max(max, r.seq), 0);
}
