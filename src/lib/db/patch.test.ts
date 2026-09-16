import { describe, expect, it } from "vitest";
import {
  applyPatch,
  getPath,
  setPath,
  type Patch,
  type PatchContext,
} from "./patch";
import { DEFAULT_STATE, StateSchema, type State } from "./schema";

const NOW = "2026-09-15T18:22:01.145Z";
const TODAY = "2026-09-15";

/** The injected clock and ref resolver. No real clock anywhere in this file. */
const ctx: PatchContext = { now: NOW, ref: (t) => `ref(${t})` };

const JOB = "greenhouse_6131079004";

/** Apply a list of patches in order, returning the final state. */
function run(state: State, ...patches: Patch[]): State {
  return patches.reduce((s, p) => applyPatch(s, p, ctx).next, state);
}

/** Every intermediate state must still satisfy the schema. */
function valid(state: State): true {
  const r = StateSchema.safeParse(JSON.parse(JSON.stringify(state)));
  if (!r.success) throw new Error(JSON.stringify(r.error.issues, null, 2));
  return true;
}

describe("purity", () => {
  it("never mutates the input state", () => {
    // DEFAULT_STATE is deep-frozen, so a mutating reducer throws here rather
    // than quietly succeeding. That is the point of freezing it.
    const before = JSON.stringify(DEFAULT_STATE);
    run(DEFAULT_STATE, { kind: "job.status", id: JOB, status: "applied" });
    expect(JSON.stringify(DEFAULT_STATE)).toBe(before);
  });

  it("is deterministic — same input, same output", () => {
    const p: Patch = { kind: "idea.add", id: "mine_a1", title: "t" };
    expect(run(DEFAULT_STATE, p)).toEqual(run(DEFAULT_STATE, p));
  });

  it("shares structure for untouched containers", () => {
    // A memo over `chapters` must not invalidate because a job changed.
    const next = run(DEFAULT_STATE, { kind: "job.note", id: JOB, note: "x" });
    expect(next.chapters).toBe(DEFAULT_STATE.chapters);
    expect(next.jobs).not.toBe(DEFAULT_STATE.jobs);
  });
});

describe("setPath / getPath", () => {
  const cases: [string, unknown][] = [
    [`jobs/${JOB}`, { status: "interested" }],
    ["moves/M1", true],
    ["checks/2026-09", "pass"],
    ["posted/a7", { at: TODAY }],
    ["myIdeas/mine_a1", { title: "t", createdAt: NOW, order: 1 }],
    ["weeks/3", { shipped: true }],
    ["chapters/noessel/1", true],
  ];

  it.each(cases)("round-trips %s", (target, value) => {
    const next = setPath(DEFAULT_STATE, target, value);
    expect(getPath(next, target)).toEqual(value);
    expect(getPath(DEFAULT_STATE, target)).toBeNull();
    expect(getPath(setPath(next, target, null), target)).toBeNull();
    valid(next);
  });

  it("reaches depth 3 for chapters and prunes an emptied book", () => {
    let s = setPath(DEFAULT_STATE, "chapters/noessel/1", true);
    s = setPath(s, "chapters/noessel/2", true);
    expect(Object.keys(s.chapters.noessel)).toEqual(["1", "2"]);

    s = setPath(s, "chapters/noessel/1", null);
    expect(s.chapters.noessel).toEqual({ "2": true });

    // Last chapter removed -> the book goes too, rather than leaving `{}`.
    s = setPath(s, "chapters/noessel/2", null);
    expect(Object.keys(s.chapters)).toEqual([]);
    valid(s);
  });

  it("returns the same object reference when nothing changed", () => {
    expect(setPath(DEFAULT_STATE, "moves/M9", null)).toBe(DEFAULT_STATE);
  });

  it("does not treat a prototype key as present", () => {
    // `"toString" in obj` is true. Using `in` here would make deleting a
    // non-existent entry look like a real change, and would log it.
    expect(getPath(DEFAULT_STATE, "moves/toString")).toBeNull();
    expect(setPath(DEFAULT_STATE, "moves/toString", null)).toBe(DEFAULT_STATE);
  });

  it("rejects a malformed target rather than guessing", () => {
    expect(() => getPath(DEFAULT_STATE, "nope/x")).toThrow(/unknown container/);
    expect(() => getPath(DEFAULT_STATE, "jobs")).toThrow(/segments/);
    expect(() => getPath(DEFAULT_STATE, "jobs/a/b")).toThrow(/segments/);
    expect(() => getPath(DEFAULT_STATE, "chapters/noessel")).toThrow(/segments/);
  });
});

/* ─ the table: every kind × create / update / delete ─────────────────────── */

type Row = {
  name: string;
  from: State;
  patch: Patch;
  target: string;
  to: unknown | null;
};

const withJobApplied = run(DEFAULT_STATE, {
  kind: "job.status",
  id: JOB,
  status: "applied",
});
const withMove = run(DEFAULT_STATE, { kind: "move.set", id: "M1", done: true });
const withCheck = run(DEFAULT_STATE, { kind: "check.set", month: "2026-09", value: "pass" });
const withPost = run(DEFAULT_STATE, { kind: "post.set", id: "a7", done: true });
const withIdea = run(DEFAULT_STATE, { kind: "idea.add", id: "mine_a1", title: "first" });
const withWeek = run(DEFAULT_STATE, { kind: "week.set", week: "1", shipped: true });
const withChapter = run(DEFAULT_STATE, {
  kind: "chapter.set",
  book: "noessel",
  chapter: 1,
  posted: true,
});

const TABLE: Row[] = [
  // job.status
  {
    name: "job.status create",
    from: DEFAULT_STATE,
    patch: { kind: "job.status", id: JOB, status: "interested" },
    target: `jobs/${JOB}`,
    to: { status: "interested", updatedAt: NOW },
  },
  {
    name: "job.status update",
    from: withJobApplied,
    patch: { kind: "job.status", id: JOB, status: "rejected" },
    target: `jobs/${JOB}`,
    to: { status: "rejected", applied: TODAY, updatedAt: NOW },
  },
  {
    name: "job.status delete (nothing else survives)",
    from: run(DEFAULT_STATE, { kind: "job.status", id: JOB, status: "interested" }),
    patch: { kind: "job.status", id: JOB, status: null },
    target: `jobs/${JOB}`,
    to: null,
  },
  // job.applied
  {
    name: "job.applied create",
    from: DEFAULT_STATE,
    patch: { kind: "job.applied", id: JOB, date: "2026-08-01" },
    target: `jobs/${JOB}`,
    to: { applied: "2026-08-01", updatedAt: NOW },
  },
  {
    name: "job.applied update overwrites explicitly",
    from: withJobApplied,
    patch: { kind: "job.applied", id: JOB, date: "2026-08-01" },
    target: `jobs/${JOB}`,
    to: { status: "applied", applied: "2026-08-01", updatedAt: NOW },
  },
  {
    name: "job.applied delete keeps the status",
    from: withJobApplied,
    patch: { kind: "job.applied", id: JOB, date: null },
    target: `jobs/${JOB}`,
    to: { status: "applied", updatedAt: NOW },
  },
  // job.note
  {
    name: "job.note create",
    from: DEFAULT_STATE,
    patch: { kind: "job.note", id: JOB, note: "referred" },
    target: `jobs/${JOB}`,
    to: { note: "referred", updatedAt: NOW },
  },
  {
    name: "job.note cleared deletes the whole entry",
    from: run(DEFAULT_STATE, { kind: "job.note", id: JOB, note: "referred" }),
    patch: { kind: "job.note", id: JOB, note: "   " },
    target: `jobs/${JOB}`,
    to: null,
  },
  // move.set
  {
    name: "move.set create",
    from: DEFAULT_STATE,
    patch: { kind: "move.set", id: "M1", done: true },
    target: "moves/M1",
    to: true,
  },
  {
    name: "move.set false deletes rather than storing false",
    from: withMove,
    patch: { kind: "move.set", id: "M1", done: false },
    target: "moves/M1",
    to: null,
  },
  // check.set
  {
    name: "check.set create",
    from: DEFAULT_STATE,
    patch: { kind: "check.set", month: "2026-09", value: "pass" },
    target: "checks/2026-09",
    to: "pass",
  },
  {
    name: "check.set update",
    from: withCheck,
    patch: { kind: "check.set", month: "2026-09", value: "fail" },
    target: "checks/2026-09",
    to: "fail",
  },
  {
    name: "check.set delete",
    from: withCheck,
    patch: { kind: "check.set", month: "2026-09", value: null },
    target: "checks/2026-09",
    to: null,
  },
  // post.set
  {
    name: "post.set create stamps today",
    from: DEFAULT_STATE,
    patch: { kind: "post.set", id: "a7", done: true },
    target: "posted/a7",
    to: { at: TODAY },
  },
  {
    name: "post.set delete",
    from: withPost,
    patch: { kind: "post.set", id: "a7", done: false },
    target: "posted/a7",
    to: null,
  },
  // idea.add / remove
  {
    name: "idea.add create",
    from: DEFAULT_STATE,
    patch: { kind: "idea.add", id: "mine_a1", title: "first", why: "because" },
    target: "myIdeas/mine_a1",
    to: { title: "first", createdAt: NOW, order: 1, why: "because" },
  },
  {
    name: "idea.remove delete",
    from: withIdea,
    patch: { kind: "idea.remove", id: "mine_a1" },
    target: "myIdeas/mine_a1",
    to: null,
  },
  // week.set
  {
    name: "week.set create",
    from: DEFAULT_STATE,
    patch: { kind: "week.set", week: "1", shipped: true },
    target: "weeks/1",
    to: { shipped: true },
  },
  {
    name: "week.set merges rather than replacing",
    from: withWeek,
    patch: { kind: "week.set", week: "1", result: "40 likes" },
    target: "weeks/1",
    to: { shipped: true, result: "40 likes" },
  },
  {
    name: "week.set emptied deletes the entry",
    from: withWeek,
    patch: { kind: "week.set", week: "1", shipped: false },
    target: "weeks/1",
    to: null,
  },
  // chapter.set
  {
    name: "chapter.set create",
    from: DEFAULT_STATE,
    patch: { kind: "chapter.set", book: "noessel", chapter: 1, posted: true },
    target: "chapters/noessel/1",
    to: true,
  },
  {
    name: "chapter.set delete",
    from: withChapter,
    patch: { kind: "chapter.set", book: "noessel", chapter: 1, posted: false },
    target: "chapters/noessel/1",
    to: null,
  },
];

describe("applyPatch — every kind × create / update / delete", () => {
  it.each(TABLE)("$name", ({ from, patch, target, to }) => {
    const before = getPath(from, target);
    const { next, change } = applyPatch(from, patch, ctx);

    expect(getPath(next, target)).toEqual(to);
    expect(change).toEqual({
      ts: NOW,
      kind: patch.kind,
      target,
      ref: `ref(${target})`,
      from: before,
      to,
    });
    valid(next);
  });

  it("covers every kind in the union", () => {
    const covered = new Set(TABLE.map((r) => r.patch.kind));
    const all: Patch["kind"][] = [
      "job.status", "job.applied", "job.note", "move.set", "check.set",
      "post.set", "idea.add", "idea.remove", "week.set", "chapter.set",
      "import.resolve",
    ];
    // import.resolve is exercised in its own block, being a state no-op.
    expect(all.filter((k) => !covered.has(k))).toEqual(["import.resolve"]);
  });
});

/* ─ the rules that are easy to get subtly wrong ──────────────────────────── */

describe("the applied stamp", () => {
  it("fires on the transition to applied", () => {
    expect(withJobApplied.jobs[JOB].applied).toBe(TODAY);
  });

  it("does not overwrite a date already there", () => {
    // Re-picking `applied` after a rejection must not rewrite when you applied.
    const later: PatchContext = { ...ctx, now: "2026-10-01T00:00:00.000Z" };
    const s1 = applyPatch(withJobApplied, { kind: "job.status", id: JOB, status: "rejected" }, later).next;
    const s2 = applyPatch(s1, { kind: "job.status", id: JOB, status: "applied" }, later).next;
    expect(s2.jobs[JOB].applied).toBe(TODAY);
  });

  it("does not stamp for any other status", () => {
    for (const status of ["interested", "screening", "offer"] as const) {
      const s = run(DEFAULT_STATE, { kind: "job.status", id: JOB, status });
      expect(s.jobs[JOB].applied).toBeUndefined();
    }
  });

  it("leaves the entry alive when a status is cleared but a date remains", () => {
    const s = run(withJobApplied, { kind: "job.status", id: JOB, status: null });
    // You did apply on that date; clearing the status does not unmake it.
    expect(s.jobs[JOB]).toEqual({ applied: TODAY, updatedAt: NOW });
  });
});

describe("idempotence", () => {
  it("idea.add twice on the same id is the first one", () => {
    const later: PatchContext = { ...ctx, now: "2026-10-01T00:00:00.000Z" };
    const once = run(DEFAULT_STATE, { kind: "idea.add", id: "mine_a1", title: "first" });
    const twice = applyPatch(
      once,
      { kind: "idea.add", id: "mine_a1", title: "second" },
      later
    );
    expect(twice.next).toBe(once);              // reference-equal: a true no-op
    expect(once.myIdeas.mine_a1.title).toBe("first");
    expect(once.myIdeas.mine_a1.createdAt).toBe(NOW);
  });

  it("orders ideas from state, so replay reproduces the number", () => {
    const s = run(
      DEFAULT_STATE,
      { kind: "idea.add", id: "mine_a1", title: "a" },
      { kind: "idea.add", id: "mine_a2", title: "b" },
      { kind: "idea.add", id: "mine_a3", title: "c" }
    );
    expect(Object.values(s.myIdeas).map((i) => i.order)).toEqual([1, 2, 3]);
  });

  it("post.set preserves the original date when re-marked", () => {
    const later: PatchContext = { ...ctx, now: "2026-10-01T00:00:00.000Z" };
    const again = applyPatch(withPost, { kind: "post.set", id: "a7", done: true }, later);
    expect(again.next.posted.a7.at).toBe(TODAY);
    expect(again.next).toBe(withPost);
  });

  // `at` exists for the migration: the reducer's own auto-stamp is right for
  // a click and destroys the date when replaying history (`social.html:824`
  // recorded when you actually posted).
  it("post.set takes an explicit `at` for a NEW record", () => {
    const r = applyPatch(
      DEFAULT_STATE,
      { kind: "post.set", id: "a7", done: true, at: "2026-08-12" },
      ctx
    );
    expect(r.next.posted.a7).toEqual({ at: "2026-08-12" });
    // And it is the value that lands in the log, not today's date.
    expect(r.change.to).toEqual({ at: "2026-08-12" });
  });

  it("an explicit `at` still cannot rewrite an EXISTING record", () => {
    const again = applyPatch(
      withPost,
      { kind: "post.set", id: "a7", done: true, at: "2020-01-01" },
      ctx
    );
    expect(again.next.posted.a7.at).toBe(TODAY);
    expect(again.next).toBe(withPost);
  });

  it("falls back to today when `at` is omitted, which is the UI path", () => {
    const r = applyPatch(DEFAULT_STATE, { kind: "post.set", id: "a9", done: true }, ctx);
    expect(r.next.posted.a9).toEqual({ at: TODAY });
  });

  it("re-applying the same absolute value is a no-op", () => {
    // Every patch is `set`, never `toggle`, so this has to hold.
    const again = applyPatch(withMove, { kind: "move.set", id: "M1", done: true }, ctx);
    expect(again.next).toBe(withMove);
  });

  it("deleting something absent is a no-op", () => {
    const r = applyPatch(DEFAULT_STATE, { kind: "move.set", id: "M9", done: false }, ctx);
    expect(r.next).toBe(DEFAULT_STATE);
    expect(r.change.from).toBeNull();
    expect(r.change.to).toBeNull();
  });
});

describe("import.resolve", () => {
  it("changes no state but leaves an auditable line", () => {
    const r = applyPatch(
      DEFAULT_STATE,
      { kind: "import.resolve", oldKey: "brex|staff product designer", assignTo: ["greenhouse_1", "greenhouse_2"] },
      ctx
    );
    expect(r.next).toBe(DEFAULT_STATE);
    expect(r.change.target).toBe("pending/brex|staff product designer");
    expect(r.change.from).toBeNull();
    expect(r.change.to).toEqual({ assignTo: ["greenhouse_1", "greenhouse_2"] });
  });
});

describe("the change record", () => {
  it("carries the whole previous and next value, not a diff", () => {
    // `from`/`to` being complete is what lets the log heal a torn snapshot.
    const r = applyPatch(withJobApplied, { kind: "job.note", id: JOB, note: "hi" }, ctx);
    expect(r.change.from).toEqual({ status: "applied", applied: TODAY, updatedAt: NOW });
    expect(r.change.to).toEqual({ status: "applied", applied: TODAY, note: "hi", updatedAt: NOW });
  });

  it("resolves ref at write time, via the injected resolver", () => {
    const named: PatchContext = { ...ctx, ref: () => "Oscar — Product Designer — New York" };
    const r = applyPatch(DEFAULT_STATE, { kind: "job.status", id: JOB, status: "applied" }, named);
    expect(r.change.ref).toBe("Oscar — Product Designer — New York");
  });

  it("survives a JSON round-trip unchanged", () => {
    const r = applyPatch(DEFAULT_STATE, { kind: "job.status", id: JOB, status: "applied" }, ctx);
    expect(JSON.parse(JSON.stringify(r.change))).toEqual(r.change);
  });
});

describe("no undefined leaks into the state", () => {
  it("a record never carries an undefined-valued key", () => {
    // JSON.stringify drops undefined, so one here would make the in-memory
    // state and the round-tripped state differ — and the replay invariant
    // compares exactly those two.
    const s = run(
      DEFAULT_STATE,
      { kind: "idea.add", id: "mine_a1", title: "t" },
      { kind: "job.status", id: JOB, status: "interested" },
      { kind: "week.set", week: "1", shipped: true }
    );
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});
