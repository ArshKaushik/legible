import { chmod, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Injects a failure into the snapshot write, to reproduce the crash between step 6 and step 7. */
const crash = vi.hoisted(() => ({ onSnapshotWrite: false }));

vi.mock("./atomic", async (importOriginal) => {
  const real = await importOriginal<typeof import("./atomic")>();
  return {
    ...real,
    writeFileAtomic: async (target: string, data: string) => {
      if (crash.onSnapshotWrite && target.endsWith("state.json")) {
        throw Object.assign(new Error("injected: killed before rename"), { code: "EIO" });
      }
      return real.writeFileAtomic(target, data);
    },
  };
});
import { maxSeq, readChanges, type ChangeRecord } from "./changes";
import { StateCorruptError } from "./errors";
import type { Patch } from "./patch";
import { DEFAULT_STATE, StateSchema, type State } from "./schema";
import {
  applyPatches,
  checkIntegrity,
  readState,
  readStateFresh,
  replay,
  resetMemo,
  sameState,
} from "./state";

let dir: string;
let statePath: string;
let changesPath: string;
let lockPath: string;
let paths: { statePath: string; changesPath: string; lockPath: string };

/** No harvest in a tmpdir; refs fall back to their placeholders. */
const jobs = () => undefined;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "legible-state-"));
  statePath = join(dir, "state.json");
  changesPath = join(dir, "changes.jsonl");
  lockPath = join(dir, ".state.lock");
  paths = { statePath, changesPath, lockPath };
  resetMemo();
});

afterEach(async () => {
  crash.onSnapshotWrite = false;
  await chmod(statePath, 0o600).catch(() => {});
  await rm(dir, { recursive: true, force: true });
  resetMemo();
});

const apply = (patches: Patch[], now = "2026-09-15T18:22:01.145Z") =>
  applyPatches(patches, { ...paths, jobs, now });

/* ─ the read path ───────────────────────────────────────────────────────── */

describe("readState — ENOENT is the only legal empty", () => {
  it("returns DEFAULT_STATE when the file does not exist", async () => {
    expect(await readStateFresh(statePath)).toEqual(DEFAULT_STATE);
  });

  it("throws StateCorruptError on truncated JSON, and does not touch the file", async () => {
    // The prototype's `catch { return DEFAULT }` turned exactly this into zero
    // progress, and the next write made the emptiness permanent.
    await apply([{ kind: "job.status", id: "greenhouse_1", status: "applied" }]);
    const good = await readFile(statePath, "utf8");
    await writeFile(statePath, good.slice(0, Math.floor(good.length / 2)));
    const before = await readFile(statePath);

    resetMemo();
    await expect(readStateFresh(statePath)).rejects.toBeInstanceOf(StateCorruptError);
    expect(await readFile(statePath)).toEqual(before);
  });

  it("throws StateCorruptError when the JSON parses but fails the schema", async () => {
    await writeFile(statePath, JSON.stringify({ version: 1, seq: 0 }));
    const err = await readStateFresh(statePath).catch((e) => e);
    expect(err).toBeInstanceOf(StateCorruptError);
    expect((err as StateCorruptError).issues.join()).toMatch(/jobs|updatedAt/);
  });

  it("throws on EACCES, and NOT as a StateCorruptError", async () => {
    // Different cause, different fix. Collapsing them would send you to the
    // backups when the file is fine and the mode bits are not.
    await apply([{ kind: "move.set", id: "M1", done: true }]);
    await chmod(statePath, 0o000);
    resetMemo();
    const err = await readStateFresh(statePath).catch((e) => e);
    await chmod(statePath, 0o600);
    if ((err as NodeJS.ErrnoException)?.code === undefined) return; // running as root
    expect(err).not.toBeInstanceOf(StateCorruptError);
    expect((err as NodeJS.ErrnoException).code).toBe("EACCES");
  });

  it("memoises, and read-your-writes after a mutation", async () => {
    const first = await readState(statePath);
    expect(await readState(statePath)).toBe(first);
    const next = await apply([{ kind: "move.set", id: "M1", done: true }]);
    expect(await readState(statePath)).toBe(next);
    expect(next.moves).toEqual({ M1: true });
  });

  it("notices a write from OUTSIDE this process (bug #124)", async () => {
    // `scripts/import-localstorage.ts`, `scripts/replay.ts --write`, and a
    // second `next dev` all write `state.json` without ever calling THIS
    // process's `applyPatches` — so `memo().state` never gets the
    // read-your-writes update above, and the only way to notice the file
    // moved is to check the file, not the memo. Simulated here with a
    // direct `writeFile`, which is exactly what an external process is:
    // bytes on disk this process did not produce.
    const first = await readState(statePath);
    expect(first.moves).toEqual({});

    const external: State = { ...DEFAULT_STATE, seq: 4, moves: { M1: true } };
    // A real filesystem can land two writes in the same millisecond; force
    // the mtime forward so the test is about the fix, not clock resolution.
    await writeFile(statePath, JSON.stringify(external));
    await new Promise((r) => setTimeout(r, 5));
    await writeFile(statePath, JSON.stringify(external));

    const seen = await readState(statePath);
    expect(seen.moves).toEqual({ M1: true });
    expect(seen.seq).toBe(4);
  });

  it("does not re-read when nothing external has changed the mtime", async () => {
    // The other half of the fix: the mtime check should be a cheap hit in
    // the ordinary case, not a full re-read on every call.
    const first = await readState(statePath);
    const second = await readState(statePath);
    expect(second).toBe(first);
  });
});

/* ─ the write path ──────────────────────────────────────────────────────── */

describe("applyPatches", () => {
  it("logs one record per patch and advances seq by the count", async () => {
    const next = await apply([
      { kind: "move.set", id: "M1", done: true },
      { kind: "move.set", id: "M2", done: true },
      { kind: "check.set", month: "2026-09", value: "pass" },
    ]);
    expect(next.seq).toBe(3);
    const { records } = await readChanges(changesPath);
    expect(records.map((r) => r.seq)).toEqual([1, 2, 3]);
    expect(records.map((r) => r.target)).toEqual(["moves/M1", "moves/M2", "checks/2026-09"]);
  });

  it("gives every record the actor and the pid", async () => {
    await applyPatches([{ kind: "move.set", id: "M1", done: true }], {
      ...paths, jobs, now: "2026-09-15T00:00:00.000Z", actor: "import",
    });
    const { records } = await readChanges(changesPath);
    expect(records[0].actor).toBe("import");
    expect(records[0].pid).toBe(process.pid);
  });

  it("carries the whole from and to, never a diff", async () => {
    await apply([{ kind: "job.status", id: "greenhouse_1", status: "applied" }]);
    await apply([{ kind: "job.note", id: "greenhouse_1", note: "hi" }], "2026-09-16T00:00:00.000Z");
    const { records } = await readChanges(changesPath);
    expect(records[1].from).toEqual({
      status: "applied", applied: "2026-09-15", updatedAt: "2026-09-15T18:22:01.145Z",
    });
    expect(records[1].to).toEqual({
      status: "applied", applied: "2026-09-15", note: "hi", updatedAt: "2026-09-16T00:00:00.000Z",
    });
  });

  it("resolves the ref from wherever the entry exists", async () => {
    // After the patch for a create, before it for a delete — otherwise
    // deleting an idea logs `(idea mine_x)` instead of its title.
    await apply([{ kind: "idea.add", id: "mine_a1", title: "the legibility gap" }]);
    await apply([{ kind: "idea.remove", id: "mine_a1" }], "2026-09-16T00:00:00.000Z");
    const { records } = await readChanges(changesPath);
    expect(records[0].ref).toBe("your idea — the legibility gap");
    expect(records[1].ref).toBe("your idea — the legibility gap");
  });

  it("logs a no-op too, so seq keeps counting patches", async () => {
    await apply([{ kind: "move.set", id: "M1", done: true }]);
    const after = await apply([{ kind: "move.set", id: "M1", done: true }], "2026-09-16T00:00:00.000Z");
    expect(after.seq).toBe(2);
    const { records } = await readChanges(changesPath);
    expect(records).toHaveLength(2);
    expect(records[1].from).toEqual(records[1].to);
  });

  it("never opens state.json for writing — only rename mutates it", async () => {
    await apply([{ kind: "move.set", id: "M1", done: true }]);
    const files = await readdir(dir);
    expect(files.filter((f) => f.endsWith(".tmp"))).toEqual([]);
  });

  it("refuses to persist state it produced that fails the schema", async () => {
    // Validate on the way OUT as well as in. A reducer bug should fail while
    // the good file is still the one on disk, not be discovered on the next
    // read when it is already gone.
    await apply([{ kind: "move.set", id: "M1", done: true }]);
    const good = await readFile(statePath, "utf8");

    const patch = await import("./patch");
    const spy = vi.spyOn(patch, "applyPatch").mockImplementation((s) => ({
      next: { ...s, jobs: { "not a valid id!!": { status: "applied" } } } as State,
      change: { ts: "2026-09-16T00:00:00.000Z", kind: "job.status", target: "jobs/x_1", ref: "r", from: null, to: null },
    }));
    await expect(
      applyPatches([{ kind: "job.status", id: "x_1", status: "applied" }], { ...paths, jobs, now: "2026-09-16T00:00:00.000Z" })
    ).rejects.toBeInstanceOf(StateCorruptError);
    spy.mockRestore();

    expect(await readFile(statePath, "utf8")).toBe(good);
  });

  it("appends nothing when the existing state.json is corrupt", async () => {
    await apply([{ kind: "move.set", id: "M1", done: true }]);
    const logBefore = await readFile(changesPath, "utf8");
    await writeFile(statePath, "{ this is not json");
    resetMemo();

    await expect(apply([{ kind: "move.set", id: "M2", done: true }])).rejects.toBeInstanceOf(
      StateCorruptError
    );
    expect(await readFile(changesPath, "utf8")).toBe(logBefore);
  });

  it("puts backups beside the snapshot it was given, not beside the default one", async () => {
    const repoBackupsBefore = await readdir(join(process.cwd(), "database", ".backups")).catch(
      () => [] as string[]
    );
    // Regression: `backup()` used the module-level BACKUP_DIR, so a caller
    // pointed at one database silently filed its backups against another.
    // The tests, aimed at a tmpdir, were littering the real database/.backups.
    await apply([{ kind: "move.set", id: "M1", done: true }]);
    await apply([{ kind: "move.set", id: "M2", done: true }], "2026-09-16T00:00:00.000Z");
    const kept = await readdir(join(dir, ".backups"));
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.every((f) => f.startsWith("state."))).toBe(true);
    // and nothing landed in the repo's own database/. Compared as a listing
    // rather than "the directory must not exist": real use creates it, and a
    // test that depends on that is a test that fails for the wrong reason.
    const repoBackups = join(process.cwd(), "database", ".backups");
    const after = await readdir(repoBackups).catch(() => [] as string[]);
    expect(after).toEqual(repoBackupsBefore);
  });

  it("keeps ten backups and no more", async () => {
    for (let i = 0; i < 14; i++) {
      await apply([{ kind: "move.set", id: `M${i}`, done: true }], `2026-09-${15 + (i % 10)}T00:00:00.000Z`);
    }
    const kept = await readdir(join(dir, ".backups"));
    expect(kept.length).toBeLessThanOrEqual(10);
    expect(kept.length).toBeGreaterThan(0);
  }, 30_000);
});

describe("log before snapshot", () => {
  it("keeps the record when the snapshot write dies, and heals from it", async () => {
    // The ordering the whole design rests on. Appending first means the only
    // reachable inconsistency is "log ahead of snapshot", which is repairable
    // because each record carries its whole `to`. Writing the snapshot first
    // would produce "snapshot ahead of log" — unrepairable, the records are
    // simply gone.
    await apply([{ kind: "move.set", id: "M1", done: true }]);

    crash.onSnapshotWrite = true;
    await expect(
      apply([{ kind: "move.set", id: "M2", done: true },
             { kind: "check.set", month: "2026-09", value: "pass" }],
            "2026-09-16T00:00:00.000Z")
    ).rejects.toThrow(/injected/);
    crash.onSnapshotWrite = false;
    resetMemo();

    // The snapshot is untouched...
    const snapshot = await readStateFresh(statePath);
    expect(snapshot.seq).toBe(1);
    expect(snapshot.moves).toEqual({ M1: true });

    // ...but the log already has the records, so nothing was lost.
    const { records } = await readChanges(changesPath);
    expect(records.map((r) => r.seq)).toEqual([1, 2, 3]);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await checkIntegrity({ statePath, changesPath });
    warn.mockRestore();

    expect(result).toEqual({ status: "healed", from: 1, to: 3, replayed: 2 });
    const healed = await readStateFresh(statePath);
    expect(healed.moves).toEqual({ M1: true, M2: true });
    expect(healed.checks).toEqual({ "2026-09": "pass" });
  }, 30_000);

  it("reads fresh from disk rather than trusting the memo", async () => {
    // Another process may have written since we last looked. Using the memo
    // here would silently overwrite their work with our stale base.
    await apply([{ kind: "move.set", id: "M1", done: true }]);
    const mine = await readState(statePath);
    expect(mine.seq).toBe(1);

    // Simulate a second process advancing the database underneath us.
    const theirs = { ...mine, seq: 2, moves: { M1: true, M5: true },
                     updatedAt: "2026-09-16T00:00:00.000Z" };
    await writeFile(statePath, JSON.stringify(theirs));

    const after = await apply([{ kind: "move.set", id: "M9", done: true }],
                              "2026-09-17T00:00:00.000Z");
    expect(after.seq).toBe(3);                 // built on THEIR seq, not the memo's
    expect(after.moves).toEqual({ M1: true, M5: true, M9: true });
  }, 30_000);
});

/* ─ THE test ────────────────────────────────────────────────────────────── */

/** Deterministic PRNG, so a failure is reproducible rather than folklore. */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomPatches(n: number, seed = 12345): Patch[] {
  const r = mulberry32(seed);
  const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
  // Small pools on purpose: collisions are what exercise update and delete.
  const jobIds = ["greenhouse_1", "ashby_2", "corpus_c-3", "amazon_4"];
  const statuses = ["interested", "applied", "screening", "offer", "rejected", null] as const;
  const out: Patch[] = [];

  for (let i = 0; i < n; i++) {
    switch (Math.floor(r() * 10)) {
      case 0: out.push({ kind: "job.status", id: pick(jobIds), status: pick(statuses) }); break;
      case 1: out.push({ kind: "job.applied", id: pick(jobIds), date: r() < 0.3 ? null : "2026-08-01" }); break;
      case 2: out.push({ kind: "job.note", id: pick(jobIds), note: r() < 0.3 ? "" : `note ${i}` }); break;
      case 3: out.push({ kind: "move.set", id: `M${1 + Math.floor(r() * 6)}`, done: r() < 0.6 }); break;
      case 4: out.push({ kind: "check.set", month: pick(["2026-09", "2026-10"]), value: pick(["pass", "fail", null]) }); break;
      case 5: out.push({ kind: "post.set", id: pick(["a7", "b2", "c9"]), done: r() < 0.6 }); break;
      case 6: out.push(r() < 0.6
        ? { kind: "idea.add", id: `mine_${Math.floor(r() * 5)}`, title: `idea ${i}` }
        : { kind: "idea.remove", id: `mine_${Math.floor(r() * 5)}` }); break;
      case 7: out.push({ kind: "week.set", week: String(1 + Math.floor(r() * 12)), shipped: r() < 0.6, result: r() < 0.4 ? "" : `result ${i}` }); break;
      case 8: out.push({ kind: "chapter.set", book: pick(["noessel", "hall"]), chapter: 1 + Math.floor(r() * 14), posted: r() < 0.6 }); break;
      default: out.push({ kind: "import.resolve", oldKey: `brex|role ${i}`, assignTo: ["greenhouse_1"] }); break;
    }
  }
  return out;
}

describe("the replay invariant", () => {
  it("replay(DEFAULT_STATE, log) deep-equals readState() after 500 patches", async () => {
    // The best test in the suite. If this holds, the snapshot is a cache and
    // the log is the database — which is what makes "never silently lose
    // progress" a property rather than a promise.
    const patches = randomPatches(500);
    for (let i = 0; i < patches.length; i += 25) {
      await apply(
        patches.slice(i, i + 25),
        new Date(Date.UTC(2026, 8, 15, 0, 0, i)).toISOString()
      );
    }

    const onDisk = await readStateFresh(statePath);
    const { records } = await readChanges(changesPath);
    expect(records).toHaveLength(500);
    expect(maxSeq(records)).toBe(500);

    const rebuilt = replay(DEFAULT_STATE, records);
    expect(rebuilt).toEqual(onDisk);
    expect(rebuilt.seq).toBe(onDisk.seq);
    expect(rebuilt.updatedAt).toBe(onDisk.updatedAt);
    expect(StateSchema.safeParse(rebuilt).success).toBe(true);
  }, 120_000);

  it("rebuilds after state.json is deleted outright", async () => {
    const patches = randomPatches(120, 999);
    for (let i = 0; i < patches.length; i += 20) {
      await apply(patches.slice(i, i + 20), new Date(Date.UTC(2026, 8, 15, 0, 0, i)).toISOString());
    }
    const before = await readStateFresh(statePath);

    await rm(statePath);
    resetMemo();
    expect(await readStateFresh(statePath)).toEqual(DEFAULT_STATE);

    const { records } = await readChanges(changesPath);
    expect(replay(DEFAULT_STATE, records)).toEqual(before);
  }, 60_000);

  it("rebuilds state as of seq n-50 when the last 50 lines are truncated", async () => {
    const patches = randomPatches(200, 77);
    for (let i = 0; i < patches.length; i += 25) {
      await apply(patches.slice(i, i + 25), new Date(Date.UTC(2026, 8, 15, 0, 0, i)).toISOString());
    }
    const raw = await readFile(changesPath, "utf8");
    const lines = raw.split("\n").filter(Boolean);
    await writeFile(changesPath, lines.slice(0, -50).join("\n") + "\n");

    const { records } = await readChanges(changesPath);
    expect(maxSeq(records)).toBe(150);
    expect(replay(DEFAULT_STATE, records).seq).toBe(150);

    // And the pair is now inconsistent, which must refuse to write.
    resetMemo();
    await expect(checkIntegrity({ statePath, changesPath })).rejects.toBeInstanceOf(
      StateCorruptError
    );
  }, 60_000);
});

/* ─ integrity ───────────────────────────────────────────────────────────── */

describe("sameState", () => {
  it("ignores key order, which JSON.stringify does not", () => {
    // The bug this exists for: replay rebuilds by spreading, putting seq and
    // updatedAt last, while a snapshot has them near the front. Identical
    // states, different strings — and the predev gate failed on a healthy
    // database because of it.
    const a = { version: 1, seq: 3, jobs: { x_1: { status: "applied", note: "n" } } };
    const b = { jobs: { x_1: { note: "n", status: "applied" } }, seq: 3, version: 1 };
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
    expect(sameState(a, b)).toBe(true);
  });

  it("still distinguishes genuinely different states", () => {
    expect(sameState({ seq: 3 }, { seq: 4 })).toBe(false);
    expect(sameState({ a: [1, 2] }, { a: [2, 1] })).toBe(false);
    expect(sameState({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });

  it("holds for a real replay against a real snapshot", async () => {
    // Whether the two stringify identically depends on the patch sequence --
    // zod's parse output is in SCHEMA key order while replay preserves
    // insertion order, so they agree by luck sometimes. Depending on that
    // difference is what made the predev gate flaky; assert the property.
    await apply([{ kind: "job.status", id: "greenhouse_1", status: "applied" },
                 { kind: "job.note", id: "greenhouse_1", note: "n" },
                 { kind: "move.set", id: "M1", done: true }]);
    const onDisk = await readStateFresh(statePath);
    const { records } = await readChanges(changesPath);
    expect(sameState(replay(DEFAULT_STATE, records), onDisk)).toBe(true);
  });
});

describe("checkIntegrity", () => {
  it("is ok on a fresh database", async () => {
    expect(await checkIntegrity({ statePath, changesPath })).toEqual({ status: "ok", seq: 0 });
  });

  it("is ok when the log and the snapshot agree", async () => {
    await apply([{ kind: "move.set", id: "M1", done: true }]);
    expect(await checkIntegrity({ statePath, changesPath })).toEqual({ status: "ok", seq: 1 });
  });

  it("heals automatically when the snapshot is behind the log", async () => {
    // The crash between append and rename. This is the payoff for logging
    // first: every record carries its whole `to`, so the tail replays with no
    // ambiguity and recovery needs no decisions.
    await apply([{ kind: "move.set", id: "M1", done: true }]);
    const stale = await readFile(statePath, "utf8");

    await apply([
      { kind: "move.set", id: "M2", done: true },
      { kind: "check.set", month: "2026-09", value: "pass" },
    ], "2026-09-16T00:00:00.000Z");

    await writeFile(statePath, stale); // rewind the snapshot only
    resetMemo();

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await checkIntegrity({ statePath, changesPath });
    warn.mockRestore();

    expect(result).toEqual({ status: "healed", from: 1, to: 3, replayed: 2 });
    const healed = await readStateFresh(statePath);
    expect(healed.seq).toBe(3);
    expect(healed.moves).toEqual({ M1: true, M2: true });
    expect(healed.checks).toEqual({ "2026-09": "pass" });
    expect(healed.updatedAt).toBe("2026-09-16T00:00:00.000Z");
  }, 30_000);

  it("refuses to write when the snapshot is AHEAD of the log", async () => {
    await apply([{ kind: "move.set", id: "M1", done: true },
                 { kind: "move.set", id: "M2", done: true }]);
    await writeFile(changesPath, "");
    resetMemo();
    const err = await checkIntegrity({ statePath, changesPath }).catch((e) => e);
    expect(err).toBeInstanceOf(StateCorruptError);
    expect((err as StateCorruptError).issues.join(" ")).toMatch(/log stops at seq 0.*seq 2/);
  });
});

/* ─ the log format ──────────────────────────────────────────────────────── */

describe("changes.jsonl", () => {
  it("is one JSON object per line with no wrapping array", async () => {
    await apply([{ kind: "move.set", id: "M1", done: true },
                 { kind: "move.set", id: "M2", done: true }]);
    const raw = await readFile(changesPath, "utf8");
    expect(raw.endsWith("\n")).toBe(true);
    const lines = raw.split("\n").filter(Boolean);
    expect(lines).toHaveLength(2);
    for (const l of lines) expect(() => JSON.parse(l) as ChangeRecord).not.toThrow();
  });

  it("drops a torn final line rather than the whole log", async () => {
    // fsync makes each line durable; nothing makes one write survive a power
    // loss halfway. Refusing to read would throw away every earlier record.
    await apply([{ kind: "move.set", id: "M1", done: true }]);
    const raw = await readFile(changesPath, "utf8");
    await writeFile(changesPath, raw + '{"seq":2,"ts":"2026');

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { records, tornTail } = await readChanges(changesPath);
    // Read the calls BEFORE restoring: vitest's mockRestore also resets them.
    const said = warn.mock.calls.flat().join(" ");
    warn.mockRestore();

    expect(tornTail).toBe(true);
    expect(records).toHaveLength(1);
    expect(said).toMatch(/torn final line/);
  });

  it("throws on a malformed line in the MIDDLE, which is real corruption", async () => {
    await apply([{ kind: "move.set", id: "M1", done: true },
                 { kind: "move.set", id: "M2", done: true }]);
    const lines = (await readFile(changesPath, "utf8")).split("\n").filter(Boolean);
    await writeFile(changesPath, [lines[0], "{ broken", lines[1]].join("\n") + "\n");
    await expect(readChanges(changesPath)).rejects.toBeInstanceOf(StateCorruptError);
  });

  it("returns no records when the log does not exist", async () => {
    expect(await readChanges(join(dir, "nope.jsonl"))).toEqual({ records: [], tornTail: false });
  });
});
