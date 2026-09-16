import { mkdtemp, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * `vi.hoisted` because `vi.mock` factories are hoisted above the imports, so a
 * plain `const` declared here would not exist yet when the factory runs.
 *
 * The mock DELEGATES to the real fs and only records — these tests assert on
 * real files on a real disk. A fully faked fs would prove the mock correct and
 * say nothing about `rename`.
 */
const spy = vi.hoisted(() => ({
  calls: [] as { fn: string; path: string; flags?: string }[],
  failRename: false,
}));

vi.mock("node:fs/promises", async (importOriginal) => {
  const real = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...real,
    open: async (path: string, flags?: string, mode?: number) => {
      spy.calls.push({ fn: "open", path: String(path), flags: String(flags) });
      const fh = await real.open(path, flags, mode);
      const realSync = fh.sync.bind(fh);
      fh.sync = async () => {
        spy.calls.push({ fn: "sync", path: String(path) });
        return realSync();
      };
      return fh;
    },
    rename: async (from: string, to: string) => {
      spy.calls.push({ fn: "rename", path: String(to) });
      if (spy.failRename) throw Object.assign(new Error("injected"), { code: "EIO" });
      return real.rename(from, to);
    },
  };
});

const { appendLineDurable, writeFileAtomic, MAX_LOG_LINE_BYTES } = await import("./atomic");

let dir: string;
let target: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "legible-atomic-"));
  target = join(dir, "state.json");
  spy.calls.length = 0;
  spy.failRename = false;
});

afterEach(() => {
  spy.failRename = false;
});

/** Everything the module did to `target`, in order. */
const touching = (p: string) => spy.calls.filter((c) => c.path === p);

describe("writeFileAtomic", () => {
  it("writes the content", async () => {
    await writeFileAtomic(target, '{"seq":1}');
    expect(await readFile(target, "utf8")).toBe('{"seq":1}');
  });

  it("replaces existing content without ever truncating in place", async () => {
    await writeFile(target, '{"seq":1}');
    spy.calls.length = 0;
    await writeFileAtomic(target, '{"seq":2}');
    expect(await readFile(target, "utf8")).toBe('{"seq":2}');
    expect(touching(target).filter((c) => c.fn === "open")).toHaveLength(0);
  });

  it("NEVER opens the target for writing — only rename mutates it", async () => {
    // The spec's central claim. 50 writes, then assert the target was never
    // opened with w / w+ / a. Everything else here can be true while this is
    // false, and if it is false the file is truncated for a moment on every
    // save — which is the window a crash lands in.
    for (let i = 0; i < 50; i++) await writeFileAtomic(target, `{"seq":${i}}`);

    const opens = touching(target).filter((c) => c.fn === "open");
    expect(opens).toHaveLength(0);

    const badFlags = spy.calls.filter(
      (c) => c.fn === "open" && c.path === target && /^(w|w\+|a|a\+|r\+)$/.test(c.flags ?? "")
    );
    expect(badFlags).toEqual([]);
    expect(touching(target).filter((c) => c.fn === "rename")).toHaveLength(50);
    expect(await readFile(target, "utf8")).toBe('{"seq":49}');
  });

  it("puts the tmp file in the target's own directory", async () => {
    // Not os.tmpdir(): across filesystems rename fails EXDEV, and the usual
    // workaround is a copy — the non-atomic write this exists to avoid.
    await writeFileAtomic(target, "x");
    const tmp = spy.calls.find((c) => c.fn === "open" && c.path.endsWith(".tmp"));
    expect(tmp).toBeDefined();
    expect(dirname(tmp!.path)).toBe(dirname(target));
  });

  it("opens the tmp file with 'wx', so it can never clobber", async () => {
    await writeFileAtomic(target, "x");
    const tmp = spy.calls.find((c) => c.fn === "open" && c.path.endsWith(".tmp"));
    expect(tmp!.flags).toBe("wx");
  });

  it("fsyncs BEFORE renaming", async () => {
    // Renaming first would publish a filename whose data is still only in the
    // page cache, so a power loss could leave the new name pointing at nothing.
    await writeFileAtomic(target, "x");
    const seq = spy.calls.filter((c) => c.fn === "sync" || c.fn === "rename").map((c) => c.fn);
    expect(seq.indexOf("sync")).toBeGreaterThanOrEqual(0);
    expect(seq.indexOf("sync")).toBeLessThan(seq.indexOf("rename"));
  });

  it("leaves the old content intact when rename throws", async () => {
    await writeFileAtomic(target, '{"seq":1}');
    spy.failRename = true;

    await expect(writeFileAtomic(target, '{"seq":2}')).rejects.toThrow("injected");

    // The whole point: a failed write is a no-op, not a corrupt file.
    expect(await readFile(target, "utf8")).toBe('{"seq":1}');
  });

  it("leaves no tmp files behind when rename throws", async () => {
    spy.failRename = true;
    await expect(writeFileAtomic(target, "x")).rejects.toThrow();
    await expect(writeFileAtomic(target, "x")).rejects.toThrow();
    expect((await readdir(dir)).filter((f) => f.endsWith(".tmp"))).toEqual([]);
  });

  it("leaves no tmp files behind after many successful writes", async () => {
    for (let i = 0; i < 20; i++) await writeFileAtomic(target, String(i));
    expect((await readdir(dir)).filter((f) => f.endsWith(".tmp"))).toEqual([]);
  });

  it("names the missing directory rather than an ENOENT about a .tmp file", async () => {
    // Neither primitive creates its directory on purpose -- withLock does, and
    // every write goes through it. Auto-creating here would let a mistyped
    // path silently grow a tree and file your progress where you will never
    // look. But the raw ENOENT named a `.tmp` file nobody asked for.
    await expect(writeFileAtomic(join(dir, "nested", "state.json"), "{}")).rejects.toThrow(
      /directory .*nested does not exist/
    );
  });

  it("does not leave the file world-readable", async () => {
    // state.json holds personal notes on live applications.
    await writeFileAtomic(target, "{}");
    expect((await stat(target)).mode & 0o077).toBe(0);
  });

  it("gives concurrent writers distinct tmp names", async () => {
    // Same tmp name under 'wx' would make one of two concurrent writes fail.
    await Promise.all(
      Array.from({ length: 20 }, (_, i) => writeFileAtomic(join(dir, `f${i}.json`), String(i)))
    );
    const tmps = spy.calls.filter((c) => c.fn === "open" && c.path.endsWith(".tmp"));
    expect(new Set(tmps.map((c) => c.path)).size).toBe(tmps.length);
  });
});

describe("appendLineDurable", () => {
  let log: string;
  beforeEach(() => {
    log = join(dir, "changes.jsonl");
  });

  it("appends one newline-terminated line per call", async () => {
    await appendLineDurable(log, '{"seq":1}');
    await appendLineDurable(log, '{"seq":2}');
    expect(await readFile(log, "utf8")).toBe('{"seq":1}\n{"seq":2}\n');
  });

  it("creates the file if it does not exist", async () => {
    await appendLineDurable(log, "first");
    expect(await readFile(log, "utf8")).toBe("first\n");
  });

  it("fsyncs every line", async () => {
    await appendLineDurable(log, "x");
    expect(touching(log).filter((c) => c.fn === "sync")).toHaveLength(1);
  });

  it("rejects an embedded newline instead of writing two records", async () => {
    // One record per line is what makes the log recoverable line-wise. An
    // embedded newline forks one record into two, the second invalid JSON.
    await expect(appendLineDurable(log, '{"a":"x\ny"}')).rejects.toThrow(/newline/);
    await expect(readFile(log, "utf8")).rejects.toThrow();
  });

  it("rejects a line too large to append atomically", async () => {
    const huge = "x".repeat(MAX_LOG_LINE_BYTES + 1);
    await expect(appendLineDurable(log, huge)).rejects.toThrow(/limit/);
  });

  it("accepts a line at exactly the limit", async () => {
    // Off-by-one guard: the cap is a ceiling, not a fence one byte below it.
    await appendLineDurable(log, "x".repeat(MAX_LOG_LINE_BYTES - 1));
    expect((await readFile(log, "utf8")).length).toBe(MAX_LOG_LINE_BYTES);
  });

  it("names the missing directory too", async () => {
    await expect(appendLineDurable(join(dir, "nested", "changes.jsonl"), "x")).rejects.toThrow(
      /directory .*nested does not exist/
    );
  });

  it("keeps every line intact under concurrent appends", async () => {
    await Promise.all(
      Array.from({ length: 200 }, (_, i) => appendLineDurable(log, JSON.stringify({ i })))
    );
    const lines = (await readFile(log, "utf8")).split("\n").filter(Boolean);
    expect(lines).toHaveLength(200);
    // Not interleaved or torn: every line is parseable and every i appears once.
    const seen = lines.map((l) => (JSON.parse(l) as { i: number }).i).sort((a, b) => a - b);
    expect(seen).toEqual(Array.from({ length: 200 }, (_, i) => i));
  });
});
