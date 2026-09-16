import { describe, expect, it } from "vitest";
import { COLUMN_ORDER, COLUMNS, type JobWithStatus } from "./columns";
import { STATUS_VALUES, statusRank } from "./statuses";

describe("COLUMNS", () => {
  it("has exactly 12 columns, in the prototype's order", () => {
    expect(COLUMNS).toHaveLength(12);
    expect(COLUMNS.map((c) => c.id)).toEqual([
      "pri", "co", "t", "sen", "loc", "comp",
      "plat", "days", "dl", "fit", "status", "live",
    ]);
    expect(COLUMN_ORDER).toEqual(COLUMNS.map((c) => c.id));
  });

  it("gives every column an accessorKey or accessorFn", () => {
    // A column with neither is a type error under ColumnDef's own types,
    // which is what makes the prototype's silent status-sort bug
    // structurally unrepeatable here — but assert it anyway, since a display
    // column (accessorKey/Fn-less) would pass typechecking while breaking
    // every sort and filter that reads this column.
    for (const col of COLUMNS) {
      const hasAccessor = "accessorKey" in col || "accessorFn" in col;
      expect(hasAccessor, `column "${col.id}" has no accessor`).toBe(true);
    }
  });

  it("marks exactly the four columns the prototype hid at sm — sen, loc, days, dl", () => {
    const hidden = COLUMNS.filter((c) => c.meta?.hideSm).map((c) => c.id);
    expect(hidden.sort()).toEqual(["days", "dl", "loc", "sen"]);
  });

  it("declares fit and comp desc-first, and leaves pri/days at the table default", () => {
    // The trap: pri, fit, days and comp are all numeric, so TanStack infers
    // sortDescFirst true for all four unless told otherwise. Only fit and
    // comp should actually start high-first (DEFDIR in the prototype).
    const byId = Object.fromEntries(COLUMNS.map((c) => [c.id, c]));
    expect(byId.fit?.sortDescFirst).toBe(true);
    expect(byId.comp?.sortDescFirst).toBe(true);
    // pri and days must not silently inherit true from their numeric type —
    // the table-level `sortDescFirst: false` (set in 3c/4a) is what makes
    // these correct, so this column def must not override it back to true.
    expect(byId.pri?.sortDescFirst).not.toBe(true);
    expect(byId.days?.sortDescFirst).not.toBe(true);
  });
});

describe("column accessors, evaluated against real rows", () => {
  const row = (overrides: Partial<JobWithStatus>): JobWithStatus =>
    ({
      id: "x_1", i: 0, co: "Acme", t: "Designer", fam: "", arch: "A", sen: "Senior",
      tsen: "Senior", yoe: null, loc: null, workplace: null, lo: null, hi: null,
      plat: "greenhouse", ats: "greenhouse", fric: "low", ai: "no", aitool: "no",
      code: "", spons: "", fit: 50, fitc: {}, pri: 3, pric: {}, live: "live",
      kind: "", origin: "", postedISO: null, days: null, stale: null, dl: null,
      dlk: null, start: null, startx: null, url: null, src: "", alsocorpus: false,
      legacyKey: "", ...overrides,
    }) as JobWithStatus;

  const accessorFor = (id: string) => {
    const col = COLUMNS.find((c) => c.id === id)!;
    if ("accessorFn" in col && col.accessorFn) return col.accessorFn;
    const key = (col as { accessorKey?: string }).accessorKey!;
    return (r: JobWithStatus) => (r as unknown as Record<string, unknown>)[key];
  };

  it("comp sorts on the low bound, 0 when unpriced — ported from sortKey()", () => {
    const accessor = accessorFor("comp");
    expect(accessor(row({ lo: 180_000 }), 0)).toBe(180_000);
    expect(accessor(row({ lo: null }), 0)).toBe(0);
  });

  it("days sorts a never-posted row to the end, not the top", () => {
    const accessor = accessorFor("days");
    expect(accessor(row({ days: 5 }), 0)).toBe(5);
    expect(accessor(row({ days: null }), 0)).toBe(9999);
  });

  it("dl sorts a missing deadline after every real ISO date", () => {
    const accessor = accessorFor("dl");
    expect(accessor(row({ dl: "2026-10-01" }), 0)).toBe("2026-10-01");
    const missing = accessor(row({ dl: null }), 0) as string;
    expect(missing > "2026-12-31").toBe(true);
  });

  it("loc reads null as an empty string, not undefined", () => {
    const accessor = accessorFor("loc");
    expect(accessor(row({ loc: null }), 0)).toBe("");
    expect(accessor(row({ loc: "Remote" }), 0)).toBe("Remote");
  });

  it("status sorts pipeline order, with untouched last — the fix for the silent no-op", () => {
    const accessor = accessorFor("status");
    // Every real status ranks below its pipeline position, strictly
    // increasing in STATUS_VALUES order.
    const ranks = STATUS_VALUES.map((v) => accessor(row({ status: v }), 0) as number);
    expect(ranks).toEqual(ranks.slice().sort((a, b) => a - b));
    expect(new Set(ranks).size).toBe(ranks.length); // no two statuses share a rank

    const untouchedRank = accessor(row({ status: undefined }), 0) as number;
    const nullRank = accessor(row({ status: null }), 0) as number;
    // Untouched ranks after every real status — the prototype's bug was that
    // this comparison was ALWAYS "", i.e. it never actually ran.
    expect(untouchedRank).toBeGreaterThan(Math.max(...ranks));
    expect(nullRank).toBe(untouchedRank);
    expect(untouchedRank).toBe(statusRank(null));
  });
});
