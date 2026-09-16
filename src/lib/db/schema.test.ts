import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HARVEST_DIR } from "./paths";
import {
  CURRENT_VERSION,
  DEFAULT_STATE,
  StateSchema,
  formatIssues,
  type State,
} from "./schema";

/**
 * A deliberately fat fixture: every container populated, every optional field
 * exercised at least once. A schema test on an empty object proves nothing,
 * and `DEFAULT_STATE` is an empty object.
 */
const FIXTURE: State = {
  version: CURRENT_VERSION,
  seq: 412,
  updatedAt: "2026-09-15T18:22:01.145Z",
  jobs: {
    // all eight ATS prefixes present in the current harvest
    greenhouse_6131079004: {
      status: "applied",
      applied: "2026-09-12",
      note: "referred by someone from the meetup",
      updatedAt: "2026-09-12T09:00:00.000Z",
    },
    "ashby_4fbfa699-a543-49da-857c-64a2c990fd06": { status: "interested" },
    "corpus_corpus-jd-product-designer-wispr-flow": { note: "screenshotted" },
    amazon_1878492: { status: "rejected", applied: "2026-08-30" },
  },
  moves: { M1: true, M12: true },
  checks: { "2026-09": "pass", "2026-08": "fail" },
  posted: {
    a7: { at: "2026-09-15", note: "did well" },
    b2: { at: "2026-09-01" },
  },
  myIdeas: {
    mine_lz9k3f: {
      title: "the legibility gap, in one chart",
      createdAt: "2026-09-14T11:02:33.000Z",
      order: 1,
    },
    // hyphen form, as the prototype writes it — carried through migration as-is
    "mine-1757962000000": {
      title: "what 49 JDs actually ask for",
      createdAt: "2026-09-14T11:04:00.000Z",
      order: 2,
      why: "Your own. Written down before it evaporated.",
      li: "draft goes here",
    },
  },
  weeks: { "1": { shipped: true, result: "posted, 40 likes" }, "2": { result: "drafted" } },
  chapters: { noessel: { "1": true, "2": true }, tufte: { "3": true } },
};

/** Narrow `parse` failures to their issue list, so assertions read as claims. */
function issues(value: unknown): string[] {
  const r = StateSchema.safeParse(value);
  if (r.success) throw new Error("expected a parse failure, but it succeeded");
  return formatIssues(r.error);
}

describe("StateSchema", () => {
  it("round-trips a fat fixture through JSON", () => {
    // The real read path is JSON.parse(readFile(...)), so parse what JSON
    // actually produces rather than the in-memory object.
    const wire = JSON.parse(JSON.stringify(FIXTURE));
    expect(StateSchema.parse(wire)).toEqual(FIXTURE);
  });

  it("accepts DEFAULT_STATE", () => {
    expect(StateSchema.parse(JSON.parse(JSON.stringify(DEFAULT_STATE)))).toEqual(
      DEFAULT_STATE
    );
  });

  it("rejects an unknown top-level key, proving strictObject", () => {
    // A typo or an un-run migration. Both should be loud.
    expect(issues({ ...FIXTURE, jobStatuses: {} }).join()).toMatch(/jobStatuses|unrecognized/i);
  });

  it("rejects an unknown key inside a job record", () => {
    expect(
      issues({ ...FIXTURE, jobs: { greenhouse_1: { status: "applied", starred: true } } }).join()
    ).toMatch(/starred|unrecognized/i);
  });

  it("rejects {} as a job record, proving the non-empty refine", () => {
    // A ghost entry inflates every count in the UI while asserting nothing.
    expect(issues({ ...FIXTURE, jobs: { greenhouse_1: {} } }).join()).toMatch(
      /empty job record/
    );
  });

  it("rejects a job record carrying only updatedAt", () => {
    expect(
      issues({
        ...FIXTURE,
        jobs: { greenhouse_1: { updatedAt: "2026-09-12T09:00:00.000Z" } },
      }).join()
    ).toMatch(/empty job record/);
  });

  it("rejects a job id with no underscore", () => {
    expect(issues({ ...FIXTURE, jobs: { greenhouse6131079004: { status: "applied" } } }).join())
      .toMatch(/\{ats\}_\{job_id\}/);
  });

  it('rejects checks keyed "Sep 2026", proving the key format', () => {
    expect(issues({ ...FIXTURE, checks: { "Sep 2026": "pass" } }).join()).toMatch(
      /YYYY-MM/
    );
  });

  it("rejects a status outside statuses.ts", () => {
    // The enum is derived from STATUS_VALUES, so this also proves they agree.
    expect(issues({ ...FIXTURE, jobs: { greenhouse_1: { status: "ghosted" } } }).length)
      .toBeGreaterThan(0);
  });

  it("rejects a move stored as false", () => {
    // Absent means false. Storing false makes the map dense for no gain and
    // makes "is it set" two questions instead of one.
    expect(issues({ ...FIXTURE, moves: { M1: false } }).length).toBeGreaterThan(0);
  });

  it("rejects a note over the 4,000-character cap", () => {
    // The cap exists so one pasted job description cannot produce a log line
    // big enough to stop appending atomically. A change record carries the
    // whole `from` AND `to`, so the note appears twice in one line.
    const long = "x".repeat(4_001);
    expect(
      issues({ ...FIXTURE, jobs: { greenhouse_1: { status: "applied", note: long } } }).length
    ).toBeGreaterThan(0);
    expect(
      StateSchema.safeParse({
        ...FIXTURE,
        jobs: { greenhouse_1: { status: "applied", note: "x".repeat(4_000) } },
      }).success
    ).toBe(true);
  });

  it("rejects an empty note rather than treating it as a cleared one", () => {
    expect(
      issues({ ...FIXTURE, jobs: { greenhouse_1: { status: "applied", note: "" } } }).length
    ).toBeGreaterThan(0);
  });

  it("rejects a date that matches the regex but does not exist", () => {
    // 2026-02-31 passes YYYY-MM-DD and sorts fine. It is not a day.
    expect(
      issues({ ...FIXTURE, jobs: { greenhouse_1: { applied: "2026-02-31" } } }).join()
    ).toMatch(/real calendar date/);
  });

  it("rejects a timestamp without milliseconds", () => {
    expect(issues({ ...FIXTURE, updatedAt: "2026-09-15T18:22:01Z" }).join()).toMatch(
      /ISO timestamp/
    );
  });

  it("rejects a negative or fractional seq", () => {
    expect(issues({ ...FIXTURE, seq: -1 }).length).toBeGreaterThan(0);
    expect(issues({ ...FIXTURE, seq: 1.5 }).length).toBeGreaterThan(0);
  });

  it("rejects a future version, so an old build cannot write a new file", () => {
    expect(issues({ ...FIXTURE, version: 2 }).length).toBeGreaterThan(0);
  });

  it("rejects a missing container rather than defaulting it", () => {
    const without: Record<string, unknown> = { ...FIXTURE };
    delete without.chapters;
    expect(issues(without).join()).toMatch(/chapters/);
  });

  it("requires order on an idea, since a map has no inherent order", () => {
    expect(
      issues({
        ...FIXTURE,
        myIdeas: { mine_x1: { title: "t", createdAt: "2026-09-14T11:02:33.000Z" } },
      }).join()
    ).toMatch(/order/);
  });

  it("names the path of every failure", () => {
    // The error screen renders these, so a bare message is not enough.
    const list = issues({ ...FIXTURE, jobs: { greenhouse_1: {} } });
    expect(list.every((l) => l.includes(":"))).toBe(true);
    expect(list.join()).toMatch(/jobs/);
  });
});

describe("DEFAULT_STATE", () => {
  it("is frozen, so a caller cannot mutate the fallback for everyone", () => {
    expect(Object.isFrozen(DEFAULT_STATE)).toBe(true);
  });

  it("is frozen at EVERY level, not just the root", () => {
    // Object.freeze is shallow. readState() returns this exact object when
    // state.json is absent, so a writable .jobs means one caller doing
    // `state.jobs[id] = ...` poisons every later "fresh" read in the process.
    for (const key of ["jobs", "moves", "checks", "posted", "myIdeas", "weeks", "chapters"] as const) {
      expect(Object.isFrozen(DEFAULT_STATE[key]), key).toBe(true);
    }
  });

  it("does not retain a mutation attempted against it", () => {
    try {
      (DEFAULT_STATE.jobs as Record<string, unknown>).zz_1 = { status: "applied" };
    } catch {
      // strict mode throws; non-strict silently no-ops. Either is fine.
    }
    expect(Object.keys(DEFAULT_STATE.jobs)).toHaveLength(0);
  });

  it("carries seq 0 and an epoch timestamp, not a clock read", () => {
    expect(DEFAULT_STATE.seq).toBe(0);
    expect(DEFAULT_STATE.updatedAt).toBe("1970-01-01T00:00:00.000Z");
  });
});

/**
 * The JOB_ID pattern is a claim about what `scripts/import_harvest.py` emits.
 * Asserting it against the real harvest is what keeps it a fact rather than my
 * assumption — if the importer ever changes its id derivation, job state would
 * fan out across two incompatible key spaces, and this is the cheapest place
 * to catch that.
 *
 * Skipped rather than failed when `harvest/` is absent: it is gitignored and
 * rebuildable, so a fresh clone has none, and a hard failure there would be
 * reporting a missing input as a broken schema.
 */
describe("JOB_ID against the real harvest", () => {
  const jobsPath = join(HARVEST_DIR, "jobs.json");
  const have = existsSync(jobsPath);

  it.skipIf(!have)("accepts every id the importer emits", () => {
    const raw = JSON.parse(readFileSync(jobsPath, "utf8"));
    const rows: { id: string }[] = Array.isArray(raw) ? raw : raw.jobs;
    expect(rows.length).toBeGreaterThan(0);

    const state = {
      ...DEFAULT_STATE,
      // one record per row, so a single bad id fails with its own path
      jobs: Object.fromEntries(rows.map((r) => [r.id, { status: "interested" }])),
    };
    const result = StateSchema.safeParse(state);
    const bad = result.success ? [] : formatIssues(result.error);
    expect(bad).toEqual([]);
  });

  it.skipIf(!have)("sees every ATS prefix, not just the common two", () => {
    const raw = JSON.parse(readFileSync(jobsPath, "utf8"));
    const rows: { id: string }[] = Array.isArray(raw) ? raw : raw.jobs;
    const prefixes = new Set(rows.map((r) => r.id.split("_")[0]));
    // ashby, greenhouse, amazon, meta, corpus, smartrecruiters, lever, workday
    expect(prefixes.size).toBeGreaterThanOrEqual(8);
  });
});

/**
 * Pins zod's handling of `__proto__`, which is neither obvious nor documented
 * here by accident.
 *
 * `JSON.parse('{"__proto__":{}}')` produces a real own, enumerable key — it is
 * visible to Object.keys and survives a spread. zod DROPS it rather than
 * validating it, so no issue is raised and no prototype is polluted. Dropping
 * is the safe behaviour, but it is silent, and silence is the failure mode
 * this whole layer exists to remove. Pinning it means a future zod that starts
 * passing the key through shows up as a failing test rather than as a
 * polluted Object.prototype.
 */
describe("__proto__ in a parsed state file", () => {
  it("is dropped, not written through to the prototype", () => {
    const jobs = JSON.parse(
      '{"__proto__":{"status":"applied"},"greenhouse_1":{"status":"applied"}}'
    );
    const result = StateSchema.safeParse({ ...DEFAULT_STATE, jobs });
    expect(result.success).toBe(true);
    if (!result.success) return;

    expect(Object.keys(result.data.jobs)).toEqual(["greenhouse_1"]);
    expect(
      Object.prototype.hasOwnProperty.call(result.data.jobs, "__proto__")
    ).toBe(false);
    // the actual danger: nothing leaked onto the shared prototype
    expect(({} as Record<string, unknown>).status).toBeUndefined();
  });
});
