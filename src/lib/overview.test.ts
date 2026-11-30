import { describe, expect, it } from "vitest";
import { DEFAULT_STATE, type State } from "./db/schema";
import type { JobRow } from "./job";
import { buildOverview, shortMove, type OverviewInputs } from "./overview";
import type { QueueRow } from "./skill-analysis";

const job = (id: string, over: Partial<JobRow> = {}): JobRow =>
  ({ id, co: "Acme", t: "Product Designer", live: "live", fit: 80, pri: 2, ...over }) as JobRow;

const q = (id: string, deadline: string, move = `${id} title: detail`): QueueRow =>
  ({ n: 1, id, move, type: "", lo: 1, hi: 2, deadline, unlocks: "", cum_lo: 0, cum_hi: 0 }) as QueueRow;

const state = (over: Partial<State> = {}): State => ({ ...DEFAULT_STATE, ...over }) as State;

function inputs(over: Partial<OverviewInputs> = {}): OverviewInputs {
  return {
    today: "2026-11-25",
    jobs: [],
    facets: { live: ["live", "closed", "unverified"] },
    meta: { importedAt: "2026-11-25" } as OverviewInputs["meta"],
    refresh: { state: "idle" },
    state: state(),
    pending: { kind: "clear" },
    queue: [],
    months: [],
    weeks: [],
    ideas: [],
    books: [],
    newgrad: [],
    funded: [],
    companies: 0,
    ...over,
  };
}

const texts = (o: ReturnType<typeof buildOverview>) => o.attention.map((a) => a.text);

describe("Apply", () => {
  it("counts roles passing the default filters (live, fit >= 60) and their priority 1s", () => {
    const o = buildOverview(
      inputs({
        jobs: [
          job("a", { pri: 1 }),
          job("b"),
          job("c", { fit: 40, pri: 1 }),
          job("d", { live: "closed", pri: 1 }),
        ],
      })
    );
    expect(o.apply.matching).toBe(2);
    expect(o.apply.p1).toBe(1);
    expect(o.apply.total).toBe(4);
  });

  it("groups tracked roles by status in pipeline order, dropping empty statuses", () => {
    const o = buildOverview(
      inputs({
        state: state({
          jobs: {
            a: { status: "applied" },
            b: { status: "interested" },
            c: { status: "applied" },
            d: { note: "note only, no status" },
          },
        }),
      })
    );
    expect(o.apply.tracked).toBe(3);
    expect(o.apply.byStatus.map((s) => [s.v, s.count])).toEqual([
      ["interested", 1],
      ["applied", 2],
    ]);
  });

  it("shows the last refresh's additions only after a completed run", () => {
    const done = buildOverview(
      inputs({
        refresh: {
          state: "done",
          finishedAt: "",
          summary: { total: 1, added: 7, gone: 0, trackedClosed: 0 },
        },
      })
    );
    expect(done.apply.added).toBe(7);
    expect(buildOverview(inputs()).apply.added).toBeNull();
  });
});

describe("Needs attention", () => {
  it("is empty when nothing is due", () => {
    expect(buildOverview(inputs()).attention).toEqual([]);
  });

  it("collapses several overdue moves into one line naming the oldest", () => {
    const o = buildOverview(
      inputs({ queue: [q("M1", "2026-09-15"), q("M2", "2026-09-30"), q("M5", "2026-12-31")] })
    );
    expect(texts(o)[0]).toBe("2 plan moves are past their deadline, M1 by 71 days");
    expect(o.attention[0].tone).toBe("urgent");
  });

  it("names a single overdue move, and ignores moves already done", () => {
    const o = buildOverview(
      inputs({
        queue: [q("M1", "2026-09-15"), q("M2", "2026-11-20")],
        state: state({ moves: { M1: true } }),
      })
    );
    expect(texts(o)).toEqual(["M2 is 5 days overdue: M2 title"]);
  });

  it("flags moves due within two weeks, but not later ones or undated ones", () => {
    const o = buildOverview(
      inputs({ queue: [q("M3", "2026-12-01"), q("M4", "2026-12-31"), q("M6", "ongoing")] })
    );
    expect(texts(o)).toEqual(["M3 is due in 6 days: M3 title"]);
    expect(o.attention[0].tone).toBe("soon");
  });

  it("nags for this month's checkpoint only in its last week, and counts past unmarked ones", () => {
    const months = [
      { m: "Oct 2026", key: "2026-10", items: [], check: "" },
      { m: "Nov 2026", key: "2026-11", items: [], check: "" },
    ];
    expect(texts(buildOverview(inputs({ months })))).toEqual([
      "Mark the Nov 2026 checkpoint, due in 5 days",
      "1 past checkpoint was never marked",
    ]);
    expect(texts(buildOverview(inputs({ months, today: "2026-11-10" })))).toEqual([
      "1 past checkpoint was never marked",
    ]);
    const marked = state({ checks: { "2026-10": "pass", "2026-11": "fail" } });
    expect(buildOverview(inputs({ months, state: marked })).attention).toEqual([]);
  });

  it("puts a failed refresh and unsorted imports first", () => {
    const o = buildOverview(
      inputs({
        refresh: { state: "failed", finishedAt: null, error: "x", restored: false },
        pending: { kind: "open", count: 3 },
        queue: [q("M1", "2026-09-15")],
      })
    );
    expect(texts(o).slice(0, 2)).toEqual([
      "The last job refresh failed",
      "3 imported records still need a home",
    ]);
  });

  it("calls a harvest older than 14 days stale", () => {
    const o = buildOverview(inputs({ meta: { importedAt: "2026-11-01" } as OverviewInputs["meta"] }));
    expect(texts(o)).toEqual(["Jobs last refreshed 24 days ago"]);
    expect(o.apply.stale).toBe(true);
  });

  it("notices saved roles whose posting has closed, but not applied ones", () => {
    const o = buildOverview(
      inputs({
        jobs: [job("a", { live: "closed" }), job("b", { live: "closed" })],
        state: state({ jobs: { a: { status: "interested" }, b: { status: "applied" } } }),
      })
    );
    expect(texts(o)).toEqual(["1 role you saved has closed"]);
  });
});

describe("Plan and Research", () => {
  it("shows the next week's idea by title, not its id", () => {
    const o = buildOverview(
      inputs({
        weeks: [{ n: 1, move: "M1", big: "a1", light: "d4", check: "" }],
        ideas: [{ id: "a1", title: "0 of 768 roles ask for testing" } as OverviewInputs["ideas"][0]],
      })
    );
    expect(o.plan.nextWeek).toEqual({ n: 1, big: "0 of 768 roles ask for testing" });
  });

  it("counts eligible new-grad programs and funded companies hiring designers", () => {
    const o = buildOverview(
      inputs({
        newgrad: [
          { company: "Databricks", may2027_eligible: true },
          { company: "Adobe", may2027_eligible: false },
          { company: "Meta", may2027_eligible: null },
        ] as OverviewInputs["newgrad"],
        funded: [
          { has_design_role: true },
          { has_design_role: false },
          { has_design_role: null },
        ] as unknown as OverviewInputs["funded"],
      })
    );
    expect(o.research.eligible).toEqual(["Databricks"]);
    expect(o.research.hiring).toBe(1);
    expect(texts(o)).toEqual(["1 new-grad program is open to you now"]);
  });
});

describe("shortMove", () => {
  it("keeps the move name before its colon", () => {
    expect(shortMove("Labelling pass: name DWA as fintech")).toBe("Labelling pass");
  });
});
