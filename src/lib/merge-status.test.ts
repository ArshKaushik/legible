import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { statusRank } from "./statuses";
import { mergeStatus, statusMapOf } from "./status-merge";
import { DEFAULT_STATE } from "./db/schema";
import type { State } from "./db/schema";
import { rowPasses, defaultFilters, buildFilterParsers } from "./filters";
import type { JobRow } from "./job";

/**
 * The 44-collision fix, asserted against the REAL harvest rather than a
 * hand-written fixture.
 *
 * The prototype keyed status by `(company + "|" + title).toLowerCase()`.
 * `import_harvest.py` preserves that old key on every row as `legacyKey`
 * precisely so this is checkable: three Brex `Staff Product Designer` reqs
 * in San Francisco, New York and Seattle all carry the identical
 * `brex|staff product designer`, so under the old scheme marking one applied
 * marked all three, and 57 of the 101 affected rows lost their own record
 * entirely.
 *
 * Reading the harvest here is deliberate. A fixture would keep passing after
 * a re-harvest changed the ids; this fails if the collision case stops
 * existing in the data, which is the only way to notice that the test has
 * stopped testing anything.
 */

const HARVEST = join(process.cwd(), "database/harvest/jobs.json");
const { jobs } = JSON.parse(readFileSync(HARVEST, "utf8")) as { jobs: JobRow[] };

const withStatus = (jobsById: State["jobs"]): State => ({
  ...DEFAULT_STATE,
  seq: 1,
  updatedAt: "2026-09-16T10:00:00.000Z",
  jobs: jobsById,
});

describe("the 44-collision fix, against the real harvest", () => {
  const collided = jobs.filter((j) => j.legacyKey === "brex|staff product designer");

  it("still has a real collision group to test — three rows sharing one legacy key", () => {
    expect(collided).toHaveLength(3);
    // Distinct cities, identical old key: this is the exact case the plan
    // measured at 44 groups / 101 rows.
    expect(new Set(collided.map((r) => r.legacyKey)).size).toBe(1);
    expect(new Set(collided.map((r) => r.loc)).size).toBe(3);
    // And the new ids are distinct, which is the whole fix.
    expect(new Set(collided.map((r) => r.id)).size).toBe(3);
  });

  it("marking ONE applied leaves the other two untouched", () => {
    const [first, ...others] = collided;
    const state = withStatus({
      [first.id]: { status: "applied", updatedAt: "2026-09-16T10:00:00.000Z" },
    });

    const merged = mergeStatus(collided, statusMapOf(state));
    const byId = Object.fromEntries(merged.map((r) => [r.id, r.status]));

    expect(byId[first.id]).toBe("applied");
    for (const other of others) expect(byId[other.id]).toBe(null);
  });

  it("and the three can hold three DIFFERENT statuses at once", () => {
    const [sf, ny, seattle] = collided;
    const state = withStatus({
      [sf.id]: { status: "applied", updatedAt: "2026-09-16T10:00:00.000Z" },
      [ny.id]: { status: "rejected", updatedAt: "2026-09-16T10:00:00.000Z" },
      [seattle.id]: { status: "interested", updatedAt: "2026-09-16T10:00:00.000Z" },
    });
    const merged = mergeStatus(collided, statusMapOf(state));
    expect(merged.map((r) => r.status)).toEqual(["applied", "rejected", "interested"]);
  });
});

describe("mergeStatus", () => {
  it("writes null, not undefined, for an untouched row", () => {
    const merged = mergeStatus([{ id: "greenhouse_1" }], {});
    // `rowPasses` and `statusRank` both branch on this value; "absent" and
    // "explicitly untouched" have to read identically to them.
    expect(merged[0]).toEqual({ id: "greenhouse_1", status: null });
    expect("status" in merged[0]).toBe(true);
  });

  it("does not mutate the rows it was given", () => {
    const rows = [{ id: "greenhouse_1" }];
    mergeStatus(rows, { greenhouse_1: "applied" });
    expect(rows[0]).toEqual({ id: "greenhouse_1" });
  });

  it("preserves order, which the pre-sort fit tiebreaker depends on", () => {
    const rows = jobs.slice(0, 50);
    const merged = mergeStatus(rows, {});
    expect(merged.map((r) => r.id)).toEqual(rows.map((r) => r.id));
  });
});

describe("what the merge unlocks downstream", () => {
  const defaults = defaultFilters(buildFilterParsers({}));

  it("`hide actioned` only bites once status is merged in — it was inert before", () => {
    const [job] = jobs;
    const filters = { ...defaults, live: "" as const, fit: 0, hideDone: true };

    // Pre-merge (no `status` field at all): nothing is hidden.
    expect(rowPasses(job, 0, filters, null)).toBe(true);

    // Post-merge with an actioned status: hidden.
    const merged = mergeStatus([job], { [job.id]: "applied" })[0];
    expect(rowPasses(merged, 0, filters, null)).toBe(false);

    // Post-merge with an open status: still shown.
    const open = mergeStatus([job], { [job.id]: "interested" })[0];
    expect(rowPasses(open, 0, filters, null)).toBe(true);
  });

  it("gives the Status column a rank to sort on, untouched last", () => {
    const merged = mergeStatus(jobs.slice(0, 3), {
      [jobs[0].id]: "rejected",
      [jobs[2].id]: "interested",
    });
    const ranked = [...merged].sort((a, b) => statusRank(a.status) - statusRank(b.status));
    // Pipeline order: interested (1) before rejected (7) before untouched (9).
    expect(ranked.map((r) => r.status)).toEqual(["interested", "rejected", null]);
  });
});
