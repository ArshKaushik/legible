import { renderToStaticMarkup } from "react-dom/server";
import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import { TABLE_COLUMNS } from "@/components/jobs/table-columns";
import type { JobWithStatus } from "./columns";
import { STATUS_VALUES } from "./statuses";
import {
  DEFAULT_SORTING,
  DESC_FIRST,
  MAX_SORT_LEVELS,
  parseSortParam,
  resolveSorting,
  serializeSortParam,
  sortParser,
} from "./sort";
// The Status column is a live picker, which reaches the state action.
vi.mock("@/app/_actions/state", () => ({ applyStatePatches: vi.fn() }));

/* ─ the encoding ────────────────────────────────────────────────────────── */

describe("serializeSortParam", () => {
  it("writes a compact, readable param", () => {
    expect(serializeSortParam([{ id: "pri", desc: false }, { id: "fit", desc: true }])).toBe(
      "pri.asc,fit.desc"
    );
  });

  it("round-trips through parse", () => {
    const state: SortingState = [
      { id: "co", desc: false },
      { id: "comp", desc: true },
      { id: "days", desc: false },
    ];
    expect(parseSortParam(serializeSortParam(state))).toEqual(state);
  });
});

describe("parseSortParam", () => {
  it("reads both directions", () => {
    expect(parseSortParam("pri.asc,fit.desc")).toEqual([
      { id: "pri", desc: false },
      { id: "fit", desc: true },
    ]);
  });

  it("returns null for junk, so nuqs falls back to the default", () => {
    expect(parseSortParam("")).toBeNull();
    expect(parseSortParam("   ")).toBeNull();
    expect(parseSortParam("nonsense")).toBeNull();
    expect(parseSortParam("pri.sideways")).toBeNull();
  });

  it("drops unknown columns individually rather than failing the whole param", () => {
    // A URL that is 90% right should sort 90% right. `dl` is the column
    // removed in 3c — an old bookmark must not break the page.
    expect(parseSortParam("bogus.asc,fit.desc")).toEqual([{ id: "fit", desc: true }]);
    expect(parseSortParam("dl.asc,pri.asc")).toEqual([{ id: "pri", desc: false }]);
  });

  it("keeps the first occurrence of a duplicated column", () => {
    // Sorting by the same column twice is not a tiebreaker, it is a typo.
    expect(parseSortParam("fit.asc,fit.desc")).toEqual([{ id: "fit", desc: false }]);
  });

  it("honours the column's own first direction for a bare id", () => {
    // `?sort=fit` should behave like clicking the Fit header once.
    expect(parseSortParam("fit")).toEqual([{ id: "fit", desc: true }]);
    expect(parseSortParam("co")).toEqual([{ id: "co", desc: false }]);
  });

  it("truncates beyond the level cap", () => {
    const parsed = parseSortParam("pri.asc,co.asc,t.asc,sen.asc,loc.asc,plat.asc");
    expect(parsed).toHaveLength(MAX_SORT_LEVELS);
    expect(parsed!.map((s) => s.id)).toEqual(["pri", "co", "t", "sen"]);
  });

  it("tolerates whitespace and empty segments", () => {
    expect(parseSortParam(" pri.asc , , fit.desc ")).toEqual([
      { id: "pri", desc: false },
      { id: "fit", desc: true },
    ]);
  });

  it("is the same function nuqs uses", () => {
    expect(sortParser.parse("fit.desc")).toEqual([{ id: "fit", desc: true }]);
    expect(sortParser.serialize([{ id: "fit", desc: true }])).toBe("fit.desc");
  });
});

/* ─ the derived desc-first set ──────────────────────────────────────────── */

describe("DESC_FIRST", () => {
  it("is exactly fit and comp, derived from the column defs", () => {
    // Pinned so a stray `sortDescFirst: true` on a third column is a test
    // failure rather than a silent behaviour change.
    expect([...DESC_FIRST].sort()).toEqual(["comp", "fit"]);
  });
});

/* ─ the adapter ─────────────────────────────────────────────────────────── */

describe("resolveSorting", () => {
  it("snaps an empty sort back to the default, and marks it soft again", () => {
    // Removing the last level must not leave the table in harvest order,
    // which is not an order anyone asked for.
    expect(resolveSorting([])).toEqual({ sorting: DEFAULT_SORTING, soft: true });
  });

  it("adopts on any explicit change", () => {
    expect(resolveSorting([{ id: "fit", desc: true }])).toEqual({
      sorting: [{ id: "fit", desc: true }],
      soft: false,
    });
  });

  it("adopts even when the user lands on the default sort themselves", () => {
    // Choosing priority-ascending is a choice, so 4b should still offer
    // "reset sort". This is the distinction the soft flag exists for.
    const r = resolveSorting([{ id: "pri", desc: false }]);
    expect(r.sorting).toEqual(DEFAULT_SORTING);
    expect(r.soft).toBe(false);
  });

  it("caps levels, including from a hand-edited URL", () => {
    // maxMultiSortColCount only guards TanStack's own `add` branch; a sort
    // arriving from the URL never passes through it.
    const many: SortingState = ["pri", "co", "t", "sen", "loc", "plat"].map((id) => ({
      id,
      desc: false,
    }));
    expect(resolveSorting(many).sorting).toHaveLength(MAX_SORT_LEVELS);
  });

  it("never hands back a mutable reference to the shared default", () => {
    const { sorting } = resolveSorting([]);
    expect(Object.isFrozen(sorting)).toBe(true);
    expect(() => {
      (sorting as SortingState).push({ id: "fit", desc: true });
    }).toThrow();
    expect(DEFAULT_SORTING).toHaveLength(1);
  });
});

/* ─ the real pipeline ───────────────────────────────────────────────────── */

/**
 * Renders the actual table server-side with a controlled sort and returns the
 * row order. Hooks run fine under `renderToStaticMarkup`, so this exercises
 * the genuine `getSortedRowModel` + accessors + `sortDescFirst` resolution
 * without jsdom and without reimplementing any of it.
 */
function sortedRows(rows: JobWithStatus[], sorting: SortingState): JobWithStatus[] {
  let captured: JobWithStatus[] = [];

  function Probe() {
    const table = useReactTable({
      data: rows,
      columns: TABLE_COLUMNS,
      getRowId: (r) => r.id,
      state: { sorting },
      onSortingChange: () => {},
      getCoreRowModel: getCoreRowModel(),
      getSortedRowModel: getSortedRowModel(),
      sortDescFirst: false,
      enableSortingRemoval: true,
      enableMultiRemove: true,
      maxMultiSortColCount: MAX_SORT_LEVELS,
    });
    captured = table.getSortedRowModel().rows.map((r) => r.original);
    return null;
  }

  renderToStaticMarkup(<Probe />);
  return captured;
}

const row = (o: Partial<JobWithStatus> & { id: string }): JobWithStatus =>
  ({
    i: 0, co: "Acme", t: "Designer", fam: "", arch: "A", sen: "mid", tsen: "mid",
    yoe: null, loc: null, workplace: null, lo: null, hi: null, plat: "greenhouse",
    ats: "greenhouse", fric: "low", ai: "no", aitool: "no", code: "", spons: "",
    fit: 50, fitc: {}, pri: 3, pric: {}, live: "live", kind: "", origin: "",
    postedISO: null, days: null, stale: null, dl: null, dlk: null, start: null,
    startx: null, url: null, src: "", alsocorpus: false, legacyKey: "", ...o,
  }) as JobWithStatus;

/**
 * The direction a column takes on its FIRST click, read off a real table
 * instance. This is the only way to test the `sortDescFirst` trap: every
 * other test here drives sorting through controlled state, which bypasses
 * `getFirstSortDir()` entirely — so they all pass whether or not the table
 * option is set.
 */
function firstSortDirs(rows: JobWithStatus[]): Record<string, string> {
  const out: Record<string, string> = {};

  function Probe() {
    const table = useReactTable({
      data: rows,
      columns: TABLE_COLUMNS,
      getRowId: (r) => r.id,
      state: { sorting: [] },
      onSortingChange: () => {},
      getCoreRowModel: getCoreRowModel(),
      getSortedRowModel: getSortedRowModel(),
      sortDescFirst: false,
      enableSortingRemoval: true,
      enableMultiRemove: true,
      maxMultiSortColCount: MAX_SORT_LEVELS,
    });
    for (const col of table.getAllColumns()) out[col.id] = col.getFirstSortDir();
    return null;
  }

  renderToStaticMarkup(<Probe />);
  return out;
}

/**
 * Drives a real click through the table and returns what the adapter would
 * have received. `toggleSorting` is the path a header click takes, so this
 * exercises TanStack's own branch logic rather than a reimplementation.
 */
function clickColumn(
  rows: JobWithStatus[],
  sorting: SortingState,
  columnId: string,
  multi = false
): SortingState {
  let received: SortingState = [];

  function Probe() {
    const table = useReactTable({
      data: rows,
      columns: TABLE_COLUMNS,
      getRowId: (r) => r.id,
      state: { sorting },
      onSortingChange: (updater) => {
        received = typeof updater === "function" ? updater(sorting) : updater;
      },
      getCoreRowModel: getCoreRowModel(),
      getSortedRowModel: getSortedRowModel(),
      sortDescFirst: false,
      enableSortingRemoval: true,
      enableMultiRemove: true,
      maxMultiSortColCount: MAX_SORT_LEVELS,
    });
    table.getColumn(columnId)!.toggleSorting(undefined, multi);
    return null;
  }

  renderToStaticMarkup(<Probe />);
  return received;
}

describe("a real click against the frozen default", () => {
  const rows = [row({ id: "a_1", pri: 1, fit: 98 }), row({ id: "a_2", pri: 4, fit: 40 })];

  it("does not try to mutate the frozen DEFAULT_SORTING", () => {
    // The freeze is only safe because every branch of TanStack's
    // toggleSorting builds a new array (filter / map / spread) rather than
    // mutating `old`. Verified by reading RowSorting.js, and pinned here so
    // a future upgrade that starts mutating fails loudly instead of
    // throwing in the browser on first click.
    expect(() => clickColumn(rows, DEFAULT_SORTING, "fit")).not.toThrow();
    expect(DEFAULT_SORTING).toEqual([{ id: "pri", desc: false }]);
  });

  it("first click on fit starts descending, on company ascending", () => {
    expect(clickColumn(rows, [], "fit")).toEqual([{ id: "fit", desc: true }]);
    expect(clickColumn(rows, [], "co")).toEqual([{ id: "co", desc: false }]);
  });

  it("a plain click replaces the whole sort rather than stacking", () => {
    const next = clickColumn(rows, [{ id: "pri", desc: false }], "fit");
    expect(next).toEqual([{ id: "fit", desc: true }]);
  });

  it("shift-click stacks a tiebreaker under the current sort", () => {
    const next = clickColumn(rows, [{ id: "pri", desc: false }], "fit", true);
    expect(next).toEqual([
      { id: "pri", desc: false },
      { id: "fit", desc: true },
    ]);
  });

  it("removing the last level yields [], which the adapter turns back into the default", () => {
    // Second click flips, third removes. This is the coupled-removal case
    // that flags alone cannot express, and the reason resolveSorting exists.
    const flipped = clickColumn(rows, [{ id: "fit", desc: true }], "fit");
    expect(flipped).toEqual([{ id: "fit", desc: false }]);

    const removed = clickColumn(rows, flipped, "fit");
    expect(removed).toEqual([]);
    expect(resolveSorting(removed)).toEqual({ sorting: DEFAULT_SORTING, soft: true });
  });
});

describe("sortDescFirst — the trap", () => {
  const rows = [row({ id: "a_1", fit: 98, pri: 1 }), row({ id: "a_2", fit: 40, pri: 4 })];

  it("starts fit and comp high-first, everything else low-first", () => {
    const dirs = firstSortDirs(rows);
    expect(dirs.fit).toBe("desc");
    expect(dirs.comp).toBe("desc");
    for (const id of ["pri", "co", "t", "sen", "loc", "plat", "days", "status"]) {
      expect(dirs[id], `column "${id}" should start ascending`).toBe("asc");
    }
  });

  it("covers status, which the spec's 'four numeric columns' misses", () => {
    // `getAutoSortDir()` returns 'asc' ONLY for strings; everything else
    // infers desc. `status`'s accessor returns `statusRank()` — a number —
    // so it is a FIFTH desc-inferring column beyond the four the spec names
    // (pri, fit, days, comp). Without the table-level default, a plain click
    // on Status would start at "untouched" and run backwards through the
    // pipeline.
    expect(firstSortDirs(rows).status).toBe("asc");
  });

  it("holds on an empty table, where every column infers desc", () => {
    // `getAutoSortDir` reads the FIRST row; with no rows the value is
    // `undefined`, which is not a string, so every column would infer
    // desc-first without the table-level setting.
    const dirs = firstSortDirs([]);
    expect(dirs.pri).toBe("asc");
    expect(dirs.co).toBe("asc");
    expect(dirs.fit).toBe("desc"); // its own columnDef still wins
  });
});

describe("the sort pipeline, through a real table instance", () => {
  it("sorting by fit puts the highest score first", () => {
    const rows = [row({ id: "a_1", fit: 43 }), row({ id: "a_2", fit: 98 }), row({ id: "a_3", fit: 71 })];
    expect(sortedRows(rows, [{ id: "fit", desc: true }]).map((r) => r.fit)).toEqual([98, 71, 43]);
  });

  it("sorting by status actually reorders — the prototype's silent no-op", () => {
    // `jobs.html:1127` lists status as sortable but sortKey() has no branch
    // for it, so every comparison was `"" vs ""` and the column did nothing.
    const rows = [
      row({ id: "a_1", status: "rejected" }),
      row({ id: "a_2" }), // untouched
      row({ id: "a_3", status: "interested" }),
      row({ id: "a_4", status: "applied" }),
    ];
    const order = sortedRows(rows, [{ id: "status", desc: false }]).map((r) => r.status ?? "none");
    expect(order).toEqual(["interested", "applied", "rejected", "none"]);
    // Untouched last, not first — and genuinely reordered from input order.
    expect(order).not.toEqual(["rejected", "none", "interested", "applied"]);
  });

  it("ranks every real status ahead of untouched", () => {
    const rows = [
      row({ id: "a_0" }),
      ...STATUS_VALUES.map((v, i) => row({ id: `a_${i + 1}`, status: v })),
    ];
    const order = sortedRows(rows, [{ id: "status", desc: false }]);
    expect(order.at(-1)!.status).toBeUndefined();
  });

  it("a multi-level sort uses later levels only as tiebreakers", () => {
    const rows = [
      row({ id: "a_1", pri: 2, fit: 90 }),
      row({ id: "a_2", pri: 1, fit: 50 }),
      row({ id: "a_3", pri: 1, fit: 80 }),
    ];
    const order = sortedRows(rows, [
      { id: "pri", desc: false },
      { id: "fit", desc: true },
    ]);
    expect(order.map((r) => r.id)).toEqual(["a_3", "a_2", "a_1"]);
  });

  it("preserves input order among ties, so the harvest's fit-desc order survives", () => {
    // The harvest ships sorted by fit descending, and Array.prototype.sort is
    // stable, so fit acts as a free final tiebreaker with no config at all —
    // which is what the master plan meant by solving it "in the data, not the
    // config".
    const rows = [
      row({ id: "a_1", pri: 1, fit: 98 }),
      row({ id: "a_2", pri: 1, fit: 95 }),
      row({ id: "a_3", pri: 1, fit: 90 }),
    ];
    expect(sortedRows(rows, [{ id: "pri", desc: false }]).map((r) => r.id)).toEqual([
      "a_1",
      "a_2",
      "a_3",
    ]);
  });

  it("the default sort puts priority 1 first", () => {
    const rows = [row({ id: "a_1", pri: 5 }), row({ id: "a_2", pri: 1 }), row({ id: "a_3", pri: 3 })];
    expect(sortedRows(rows, DEFAULT_SORTING).map((r) => r.pri)).toEqual([1, 3, 5]);
  });
});
