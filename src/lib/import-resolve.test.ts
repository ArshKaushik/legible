import { describe, expect, it } from "vitest";
import {
  FANOUT_SAFE,
  canFanOut,
  pendingStatusOf,
  resolutionPatches,
  type PendingItem,
  type PendingReadResult,
} from "./import-resolve";
import { STATUS_VALUES } from "./statuses";
import { applyPatch } from "./db/patch";
import { DEFAULT_STATE } from "./db/schema";

/**
 * What `/import`'s four buttons mean, tested without a browser.
 *
 * The fixture is the real 3-way Brex collision — `database/harvest/oldkeys.json`
 * maps `brex|staff product designer` to three requisition ids, and it is the
 * group the whole phase exists for. `"all of them"` is the only button that
 * can write something untrue, so most of this file is about refusing it.
 */

const item = (
  record: PendingItem["record"],
  candidates = ["greenhouse_2", "greenhouse_3", "greenhouse_4"]
): PendingItem => ({
  kind: "ambiguous",
  oldKey: "brex|staff product designer",
  record,
  candidates,
  resolvedAt: null,
  resolvedTo: null,
});

describe("canFanOut", () => {
  it("allows exactly the three non-committal statuses", () => {
    for (const status of FANOUT_SAFE) {
      expect(canFanOut({ status })).toBe(true);
    }
  });

  it("refuses every status that is a fact about one requisition", () => {
    const committal = STATUS_VALUES.filter((s) => !FANOUT_SAFE.includes(s));
    // Named explicitly as well as derived, so adding a status to
    // `statuses.ts` cannot quietly widen what gets duplicated.
    expect(committal).toEqual([
      "applied",
      "screening",
      "onsite",
      "offer",
      "rejected",
      "dropped",
    ]);
    for (const status of committal) {
      expect(canFanOut({ status })).toBe(false);
    }
  });

  it("refuses a safe status once it carries an applied date", () => {
    expect(canFanOut({ status: "interested", applied: "2026-09-01" })).toBe(false);
  });

  it("refuses a safe status once it carries a note", () => {
    // "recruiter said the NY one is the real opening" is about one of them.
    expect(canFanOut({ status: "interested", note: "spoke to the NY recruiter" })).toBe(false);
  });

  it("refuses an empty record — there is nothing to copy", () => {
    expect(canFanOut({})).toBe(false);
  });

  it("narrows to the statuses the caller opted into, and never widens", () => {
    // This is the `--fanout-statuses=save-later` case: the flag can ask for
    // less than FANOUT_SAFE, and cannot ask for more (the CLI rejects an
    // unsafe value before it reaches here, but the rule holds regardless).
    expect(canFanOut({ status: "interested" }, ["save-later"])).toBe(false);
    expect(canFanOut({ status: "save-later" }, ["save-later"])).toBe(true);
    expect(canFanOut({ status: "applied" }, ["applied"])).toBe(true);
  });
});

describe("resolutionPatches — this one", () => {
  it("writes the record to exactly the candidate picked", () => {
    const patches = resolutionPatches(
      item({ status: "applied", applied: "2026-08-03", note: "referred by a friend" }),
      { type: "one", id: "greenhouse_3" }
    );
    expect(patches).toEqual([
      {
        kind: "import.resolve",
        oldKey: "brex|staff product designer",
        assignTo: ["greenhouse_3"],
      },
      { kind: "job.status", id: "greenhouse_3", status: "applied" },
      { kind: "job.applied", id: "greenhouse_3", date: "2026-08-03" },
      { kind: "job.note", id: "greenhouse_3", note: "referred by a friend" },
    ]);
  });

  it("orders status before applied, so the explicit date beats the auto-stamp", () => {
    const patches = resolutionPatches(item({ status: "applied", applied: "2026-08-03" }), {
      type: "one",
      id: "greenhouse_2",
    });
    let state = DEFAULT_STATE;
    for (const patch of patches) {
      state = applyPatch(state, patch, {
        now: "2026-09-16T10:00:00.000Z",
        ref: () => "",
      }).next;
    }
    // `patch.ts` stamps today's date on the transition to "applied". If the
    // two patches were the other way round, the migration would claim you
    // applied today rather than in August.
    expect(state.jobs.greenhouse_2?.applied).toBe("2026-08-03");
  });

  it("blanks the auto-stamp when the old record had a status but no date", () => {
    const patches = resolutionPatches(item({ status: "applied" }), {
      type: "one",
      id: "greenhouse_2",
    });
    expect(patches).toContainEqual({ kind: "job.applied", id: "greenhouse_2", date: null });
    let state = DEFAULT_STATE;
    for (const patch of patches) {
      state = applyPatch(state, patch, {
        now: "2026-09-16T10:00:00.000Z",
        ref: () => "",
      }).next;
    }
    // The old page never recorded one, so inventing today's is a fabrication.
    // `date: null` DELETES the field (`patch.ts:332`) rather than nulling it,
    // which is what the schema wants — `applied` is `.optional()`, not
    // `.nullable()`, so a null would fail validation on the way to disk.
    expect(state.jobs.greenhouse_2).toEqual({
      status: "applied",
      updatedAt: "2026-09-16T10:00:00.000Z",
    });
  });

  it("refuses an id that is not one of the candidates", () => {
    expect(() =>
      resolutionPatches(item({ status: "interested" }), { type: "one", id: "greenhouse_9" })
    ).toThrow(/not a candidate/);
  });
});

describe("resolutionPatches — all of them", () => {
  it("writes a non-committal status to every candidate", () => {
    const patches = resolutionPatches(item({ status: "interested" }), { type: "all" });
    expect(patches).toEqual([
      {
        kind: "import.resolve",
        oldKey: "brex|staff product designer",
        assignTo: ["greenhouse_2", "greenhouse_3", "greenhouse_4"],
      },
      { kind: "job.status", id: "greenhouse_2", status: "interested" },
      { kind: "job.status", id: "greenhouse_3", status: "interested" },
      { kind: "job.status", id: "greenhouse_4", status: "interested" },
    ]);
  });

  it("throws rather than duplicating a committal status", () => {
    expect(() =>
      resolutionPatches(item({ status: "applied", applied: "2026-08-03" }), { type: "all" })
    ).toThrow(/assert something untrue/);
  });

  it("throws for a safe status carrying a note", () => {
    expect(() =>
      resolutionPatches(item({ status: "save-later", note: "the Austin one" }), { type: "all" })
    ).toThrow(/assert something untrue/);
  });
});

describe("resolutionPatches — discard", () => {
  it("logs the decision and writes no job state at all", () => {
    const patches = resolutionPatches(item({ status: "rejected" }), { type: "discard" });
    expect(patches).toEqual([
      { kind: "import.resolve", oldKey: "brex|staff product designer", assignTo: [] },
    ]);
  });

  it("leaves state untouched, so the marker is the whole record of it", () => {
    const patches = resolutionPatches(item({ status: "rejected", note: "no thanks" }), {
      type: "discard",
    });
    let state = DEFAULT_STATE;
    for (const patch of patches) {
      state = applyPatch(state, patch, {
        now: "2026-09-16T10:00:00.000Z",
        ref: () => "",
      }).next;
    }
    expect(state.jobs).toEqual({});
    expect(state).toEqual(DEFAULT_STATE);
  });

  it("works for an unmatched record, which has no candidates to pick from", () => {
    const patches = resolutionPatches(
      { ...item({ status: "applied" }, []), kind: "unmatched" },
      { type: "discard" }
    );
    expect(patches).toHaveLength(1);
  });
});

describe("the marker never reaches state", () => {
  it("contributes nothing, so the replay invariant is untouched", () => {
    const { next, change } = applyPatch(
      DEFAULT_STATE,
      { kind: "import.resolve", oldKey: "brex|staff product designer", assignTo: ["greenhouse_2"] },
      { now: "2026-09-16T10:00:00.000Z", ref: () => "" }
    );
    expect(next).toBe(DEFAULT_STATE);
    expect(change.target).toBe("pending/brex|staff product designer");
    expect(change.from).toBeNull();
    expect(change.to).toEqual({ assignTo: ["greenhouse_2"] });
  });
});

describe("pendingStatusOf — the rail's banner, reduced from a read result", () => {
  const entry = (over: Partial<PendingItem> = {}): PendingItem => ({
    kind: "ambiguous",
    oldKey: "brex|staff product designer",
    record: { status: "interested" },
    candidates: ["greenhouse_2", "greenhouse_3"],
    resolvedAt: null,
    resolvedTo: null,
    ...over,
  });

  it("is clear when the migration has never been run", () => {
    const result: PendingReadResult = { ok: false, reason: "no-file", message: "no-file" };
    expect(pendingStatusOf(result)).toEqual({ kind: "clear" });
  });

  it("is clear when the file exists but every entry is resolved", () => {
    const result: PendingReadResult = {
      ok: true,
      items: [entry({ resolvedAt: "2026-09-16T09:00:00.000Z", resolvedTo: ["greenhouse_2"] })],
    };
    expect(pendingStatusOf(result)).toEqual({ kind: "clear" });
  });

  it("is clear for an empty file — a migration that had nothing to ask", () => {
    expect(pendingStatusOf({ ok: true, items: [] })).toEqual({ kind: "clear" });
  });

  it("counts only the OPEN entries, not the file length", () => {
    const result: PendingReadResult = {
      ok: true,
      items: [
        entry({ oldKey: "a" }),
        entry({ oldKey: "b", resolvedAt: "2026-09-16T09:00:00.000Z", resolvedTo: ["greenhouse_2"] }),
        entry({ oldKey: "c" }),
      ],
    };
    expect(pendingStatusOf(result)).toEqual({ kind: "open", count: 2 });
  });

  it("is an error — never a silent zero — when the file is corrupt", () => {
    // Collapsing this into `clear` would tell the rail nothing is pending
    // when the truth is unknown; that is worse than a visible read error.
    const result: PendingReadResult = {
      ok: false,
      reason: "unreadable",
      message: "database/import-pending.json is not valid JSON: Unexpected token",
    };
    expect(pendingStatusOf(result)).toEqual({
      kind: "error",
      message: "database/import-pending.json is not valid JSON: Unexpected token",
    });
  });
});
