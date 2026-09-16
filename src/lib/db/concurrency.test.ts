import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { appendLineDurable, writeFileAtomic } from "./atomic";
import { DEFAULT_TIMEOUT_MS, STALE_MS, enqueue, isLocked, withLock } from "./lock";
import { LockTimeoutError } from "./errors";

const HERE = dirname(fileURLToPath(import.meta.url));

let dir: string;
let statePath: string;
let logPath: string;
let lockPath: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "legible-conc-"));
  statePath = join(dir, "state.json");
  logPath = join(dir, "changes.jsonl");
  lockPath = join(dir, ".state.lock");
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

/**
 * The critical section, with no knowledge of what a `Patch` is — which is the
 * whole reason locking is its own sub-phase.
 *
 * Read the counter, claim the next value, log it, then snapshot it. If the
 * lock does not hold, two writers read the same `seq` and one of them is lost:
 * the log ends up with a duplicate number and a missing one, which is exactly
 * the signature the assertions below look for.
 */
async function bump(): Promise<void> {
  await withLock(
    async () => {
      const raw = await readFile(statePath, "utf8").catch(() => '{"seq":0}');
      const seq = (JSON.parse(raw) as { seq: number }).seq + 1;
      await appendLineDurable(logPath, JSON.stringify({ seq, pid: process.pid }));
      await writeFileAtomic(statePath, JSON.stringify({ seq }));
    },
    { lockPath, timeoutMs: 30_000 }
  );
}

async function loggedSeqs(): Promise<number[]> {
  const raw = await readFile(logPath, "utf8");
  return raw
    .split("\n")
    .filter(Boolean)
    .map((l) => (JSON.parse(l) as { seq: number }).seq);
}

/** 1..n with no gaps and no repeats. */
function expectContiguous(seqs: number[], n: number) {
  expect(seqs).toHaveLength(n);
  expect([...seqs].sort((a, b) => a - b)).toEqual(Array.from({ length: n }, (_, i) => i + 1));
}

describe("tier 1 — the in-process serial queue", () => {
  it("serialises 200 concurrent writers with no gaps or repeats", async () => {
    await Promise.all(Array.from({ length: 200 }, () => bump()));
    expectContiguous(await loggedSeqs(), 200);
    expect(JSON.parse(await readFile(statePath, "utf8"))).toEqual({ seq: 200 });
  }, 60_000);

  it("never runs two critical sections at once", async () => {
    let live = 0;
    let peak = 0;
    await Promise.all(
      Array.from({ length: 40 }, () =>
        withLock(
          async () => {
            peak = Math.max(peak, ++live);
            await new Promise((r) => setTimeout(r, 1));
            live--;
          },
          { lockPath }
        )
      )
    );
    expect(peak).toBe(1);
  }, 30_000);

  it("a rejected write does not wedge every later write", async () => {
    // Verified by mutation: removing EITHER error handler in `enqueue` alone
    // still passes, because each covers the other. Removing both wedges the
    // queue and fails here — after one failure the app stops saving, with no
    // error at the call site that broke.
    await expect(enqueue(async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    await expect(enqueue(async () => "ok")).resolves.toBe("ok");

    await expect(
      withLock(async () => { throw new Error("inner"); }, { lockPath })
    ).rejects.toThrow("inner");
    await bump();
    expect(await loggedSeqs()).toEqual([1]);
  }, 30_000);

  it("creates the database directory on first run", async () => {
    // A fresh clone has no `database/`. Every write goes through withLock, so
    // this is the one place that needs to handle its absence.
    const fresh = await mkdtemp(join(tmpdir(), "legible-fresh-"));
    await withLock(async () => "ok", { lockPath: join(fresh, "database", ".state.lock") });
    await rm(fresh, { recursive: true, force: true });
  });

  it("rejects a synchronous throw instead of letting it escape the queue", async () => {
    await expect(
      withLock((() => { throw new Error("sync"); }) as () => Promise<void>, { lockPath })
    ).rejects.toThrow("sync");
    // and the lock is still released
    await expect(readFile(lockPath, "utf8")).rejects.toThrow(/ENOENT/);
  });

  it("serialises across DIFFERENT lockPaths as well", async () => {
    // Tier 1 is one queue per process regardless of path, because there is one
    // database. Worth pinning: it means an unrelated lock path does NOT buy
    // parallelism, which would otherwise be a surprising discovery later.
    let live = 0, peak = 0;
    const body = async () => {
      peak = Math.max(peak, ++live);
      await new Promise((r) => setTimeout(r, 2));
      live--;
    };
    await Promise.all([
      withLock(body, { lockPath: join(dir, "a.lock") }),
      withLock(body, { lockPath: join(dir, "b.lock") }),
    ]);
    expect(peak).toBe(1);
  });

  it("releases the lockfile even when the body throws", async () => {
    await expect(
      withLock(async () => { throw new Error("x"); }, { lockPath })
    ).rejects.toThrow("x");
    await expect(readFile(lockPath, "utf8")).rejects.toThrow(/ENOENT/);
  });

  it("leaves no rejected promise as the queue tail", async () => {
    // Storing the result directly would leave a rejected promise parked on
    // globalThis and surface later as an unhandled rejection.
    const unhandled: unknown[] = [];
    const onUnhandled = (e: unknown) => unhandled.push(e);
    process.on("unhandledRejection", onUnhandled);
    await expect(enqueue(async () => { throw new Error("boom"); })).rejects.toThrow();
    await new Promise((r) => setTimeout(r, 50));
    process.off("unhandledRejection", onUnhandled);
    expect(unhandled).toEqual([]);
  });

  it("parks a resolved promise as the queue tail, never a rejected one", () => {
    // The invariant the tail's error handler exists for, asserted directly
    // rather than inferred from the absence of a warning.
    const h = (globalThis as unknown as Record<symbol, { queue: Promise<void> }>)[
      Symbol.for("legible.db.queue")
    ];
    return expect(h.queue).resolves.toBeUndefined();
  });
});

describe("tier 1 — pinned to globalThis, not to the module", () => {
  it("two evaluations of the module share one queue", async () => {
    // This is the test a module-level `let queue` fails. `next dev` evaluates
    // a module more than once — Turbopack's rsc/ssr/app-route layers, plus HMR
    // — so two instances must still serialise against each other. Reimporting
    // after resetModules reproduces exactly that.
    vi.resetModules();
    const a = await import("./lock");
    vi.resetModules();
    const b = await import("./lock");
    expect(a).not.toBe(b);

    let live = 0;
    let peak = 0;
    const body = async () => {
      peak = Math.max(peak, ++live);
      await new Promise((r) => setTimeout(r, 2));
      live--;
    };
    await Promise.all([
      ...Array.from({ length: 10 }, () => a.withLock(body, { lockPath })),
      ...Array.from({ length: 10 }, () => b.withLock(body, { lockPath })),
    ]);
    expect(peak).toBe(1);
  }, 30_000);

  it("parks the queue under a Symbol.for key", () => {
    const g = globalThis as unknown as Record<symbol, unknown>;
    expect(g[Symbol.for("legible.db.queue")]).toBeDefined();
  });
});

describe("re-entrancy", () => {
  it("throws instead of deadlocking when nested", async () => {
    // Tier 1 has no timeout, so a nested call would wait for the outer one to
    // finish while the outer one waits for it — a silent permanent hang.
    await expect(
      withLock(async () => withLock(async () => "never", { lockPath }), { lockPath })
    ).rejects.toThrow(/not re-entrant/);
  }, 20_000);

  it("reports whether the current context holds the lock", async () => {
    expect(isLocked()).toBe(false);
    await withLock(async () => { expect(isLocked()).toBe(true); }, { lockPath });
    expect(isLocked()).toBe(false);
  });

  it("still releases the lock after a re-entrancy throw", async () => {
    await expect(
      withLock(async () => withLock(async () => "x", { lockPath }), { lockPath })
    ).rejects.toThrow();
    await bump();
    expect(await loggedSeqs()).toEqual([1]);
  }, 20_000);
});

describe("tier 2 — the lockfile", () => {
  it("defaults to a 5s timeout and a 30s staleness window", () => {
    expect(DEFAULT_TIMEOUT_MS).toBe(5_000);
    expect(STALE_MS).toBe(30_000);
  });

  it("times out rather than writing unlocked when a live process holds it", async () => {
    // Our own pid is unambiguously alive.
    await writeFile(
      lockPath,
      JSON.stringify({ pid: process.pid, token: "someone-else", startedAt: new Date().toISOString() })
    );

    const started = Date.now();
    await expect(
      withLock(async () => { throw new Error("must not run"); }, { lockPath, timeoutMs: 300 })
    ).rejects.toBeInstanceOf(LockTimeoutError);
    expect(Date.now() - started).toBeGreaterThanOrEqual(250);

    // Nothing was written, and the holder's lockfile is untouched.
    await expect(readFile(logPath, "utf8")).rejects.toThrow(/ENOENT/);
    expect(JSON.parse(await readFile(lockPath, "utf8")).token).toBe("someone-else");
  }, 20_000);

  it("names the holding pid in the error", async () => {
    await writeFile(lockPath, JSON.stringify({ pid: process.pid, token: "t", startedAt: "x" }));
    const err = await withLock(async () => 1, { lockPath, timeoutMs: 200 }).catch((e) => e);
    expect(err).toBeInstanceOf(LockTimeoutError);
    expect((err as LockTimeoutError).heldByPid).toBe(process.pid);
    expect(String(err)).toContain(String(process.pid));
  }, 20_000);

  it("steals a lockfile whose holder is dead", async () => {
    const dead = await deadPid();
    await writeFile(
      lockPath,
      JSON.stringify({ pid: dead, token: "t", startedAt: new Date().toISOString() })
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await bump();
    warn.mockRestore();
    expect(await loggedSeqs()).toEqual([1]);
  }, 20_000);

  it("warns loudly when it steals, rather than stealing silently", async () => {
    const dead = await deadPid();
    await writeFile(lockPath, JSON.stringify({ pid: dead, token: "t", startedAt: "x" }));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await bump();
    const said = warn.mock.calls.flat().join(" ");
    warn.mockRestore();
    expect(said).toMatch(/dead lock/);
    expect(said).toContain(String(dead));
  }, 20_000);

  it("steals an unreadable lockfile only once it is stale", async () => {
    // A lockfile caught mid-write is unreadable but its holder may be alive,
    // so age is the only safe signal.
    await writeFile(lockPath, "");
    await expect(
      withLock(async () => 1, { lockPath, timeoutMs: 200 })
    ).rejects.toBeInstanceOf(LockTimeoutError);
  }, 20_000);

  it("does not remove a lockfile that another process now holds", async () => {
    // If our critical section outran STALE_MS, someone may have judged us
    // abandoned. Unlinking blindly would delete THEIR lock and admit a third
    // writer alongside them.
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await withLock(
      async () => {
        await writeFile(
          lockPath,
          JSON.stringify({ pid: 999_999, token: "theirs", startedAt: "x" })
        );
      },
      { lockPath }
    );
    const said = warn.mock.calls.flat().join(" ");
    warn.mockRestore();
    expect(JSON.parse(await readFile(lockPath, "utf8")).token).toBe("theirs");
    expect(said).toMatch(/now held by pid 999999/);
  }, 20_000);
});

/**
 * THE test. An in-process-only mutex passes everything above and fails here.
 *
 * Four real `node` processes, 50 writes each, one directory. The workers load
 * the actual `lock.ts` — not a copy — through a tiny resolve hook, because
 * Node 24 strips TypeScript natively but will not resolve the extensionless
 * relative imports TypeScript source uses.
 */
describe("tier 2 — four separate processes", () => {
  it("200 writes across 4 processes stay contiguous", async () => {
    const fixtures = await mkdtemp(join(tmpdir(), "legible-worker-"));
    const hook = join(fixtures, "resolve-ts.mjs");
    const worker = join(fixtures, "worker.mjs");

    await writeFile(
      hook,
      `import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith(".") && !/\\.[a-z]+$/i.test(specifier)) {
      try {
        const u = new URL(specifier + ".ts", context.parentURL);
        if (existsSync(fileURLToPath(u))) return next(specifier + ".ts", context);
      } catch {}
    }
    return next(specifier, context);
  },
});
`
    );

    await writeFile(
      worker,
      `import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
const SRC = process.env.SRC, DIR = process.env.DIR, N = Number(process.env.N);
const { withLock } = await import(pathToFileURL(join(SRC, "lock.ts")).href);
const { appendLineDurable, writeFileAtomic } = await import(
  pathToFileURL(join(SRC, "atomic.ts")).href
);
const statePath = join(DIR, "state.json");
const logPath = join(DIR, "changes.jsonl");
const lockPath = join(DIR, ".state.lock");
for (let i = 0; i < N; i++) {
  await withLock(
    async () => {
      const raw = await readFile(statePath, "utf8").catch(() => '{"seq":0}');
      const seq = JSON.parse(raw).seq + 1;
      await appendLineDurable(logPath, JSON.stringify({ seq, pid: process.pid }));
      await writeFileAtomic(statePath, JSON.stringify({ seq }));
    },
    { lockPath, timeoutMs: 60000 }
  );
}
`
    );

    const run = (): Promise<{ code: number | null; stderr: string }> =>
      new Promise((resolve, reject) => {
        const child = spawn(
          process.execPath,
          ["--import", pathToFileURL(hook).href, worker],
          { env: { ...process.env, SRC: HERE, DIR: dir, N: "50" }, stdio: "pipe" }
        );
        let stderr = "";
        child.stderr.on("data", (d) => (stderr += String(d)));
        child.on("error", reject);
        child.on("close", (code) => resolve({ code, stderr }));
      });

    const results = await Promise.all([run(), run(), run(), run()]);
    await rm(fixtures, { recursive: true, force: true });

    for (const r of results) {
      expect(r.stderr, r.stderr).not.toMatch(/Error|ERR_/);
      expect(r.code).toBe(0);
    }

    const seqs = await loggedSeqs();
    expectContiguous(seqs, 200);
    expect(JSON.parse(await readFile(statePath, "utf8"))).toEqual({ seq: 200 });

    // Genuinely four processes, not one doing the work four times.
    const raw = await readFile(logPath, "utf8");
    const pids = new Set(
      raw.split("\n").filter(Boolean).map((l) => (JSON.parse(l) as { pid: number }).pid)
    );
    expect(pids.size).toBe(4);
  }, 180_000);
});

/** A pid that is certainly not running: spawn something, then wait for it to exit. */
async function deadPid(): Promise<number> {
  const child = spawn(process.execPath, ["-e", ""], { stdio: "ignore" });
  const pid = child.pid!;
  await new Promise((r) => child.on("close", r));
  await new Promise((r) => setTimeout(r, 20));
  return pid;
}
