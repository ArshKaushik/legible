import { renderToStaticMarkup } from "react-dom/server";
import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
  type Table as ReactTable,
} from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import type { JobWithStatus } from "@/lib/columns";
import { DEFAULT_SORTING, MAX_SORT_LEVELS, resolveSorting } from "@/lib/sort";
import { TABLE_COLUMNS } from "./table-columns";
import {
  SortBar,
  addLevel,
  columnLabel,
  flipLevel,
  removeLevel,
  resetSort,
  sortWord,
} from "./sort-bar";
// The Status column is a live picker, which reaches the state action.
vi.mock("@/app/_actions/state", () => ({ applyStatePatches: vi.fn() }));

/**
 * The eleven-case matrix, driven the same way as 4a's sort tests: a real
 * `useReactTable` instance, rendered via `renderToStaticMarkup` so hooks run
 * without jsdom, with the interaction simulated by calling the exact
 * function the component wires to that affordance — `flipLevel` for a chip
 * label click, `removeLevel` for `×`, `addLevel` for the dropdown,
 * `resetSort` for the reset button. What each of those functions decides to
 * call, and with what arguments, is the actual thing this phase built.
 */

const row = (o: Partial<JobWithStatus> & { id: string }): JobWithStatus =>
  ({
    i: 0, co: "Acme", t: "Designer", fam: "", arch: "A", sen: "mid", tsen: "mid",
    yoe: null, loc: null, workplace: null, lo: null, hi: null, plat: "greenhouse",
    ats: "greenhouse", fric: "low", ai: "no", aitool: "no", code: "", spons: "",
    fit: 50, fitc: {}, pri: 3, pric: {}, live: "live", kind: "", origin: "",
    postedISO: null, days: null, stale: null, dl: null, dlk: null, start: null,
    startx: null, url: null, src: "", alsocorpus: false, legacyKey: "", ...o,
  }) as JobWithStatus;

const ROWS = [row({ id: "a_1" }), row({ id: "a_2" })];

/**
 * Drives one action against a real table starting from `sorting`, and
 * returns the sort state that emerged AFTER passing through the exact same
 * `resolveSorting` adapter `jobs-view.tsx` uses — so these tests see what
 * the app actually ends up with, not a raw TanStack intermediate.
 */
function drive(
  sorting: SortingState,
  act: (table: ReactTable<JobWithStatus>) => void
): { sorting: SortingState; soft: boolean } {
  let result = { sorting, soft: sorting === DEFAULT_SORTING };

  function Probe() {
    const table = useReactTable({
      data: ROWS,
      columns: TABLE_COLUMNS,
      getRowId: (r) => r.id,
      state: { sorting },
      onSortingChange: (updater) => {
        const next = typeof updater === "function" ? updater(sorting) : updater;
        result = resolveSorting(next);
      },
      getCoreRowModel: getCoreRowModel(),
      getSortedRowModel: getSortedRowModel(),
      sortDescFirst: false,
      enableSortingRemoval: true,
      enableMultiRemove: true,
      maxMultiSortColCount: MAX_SORT_LEVELS,
    });
    act(table);
    return null;
  }

  renderToStaticMarkup(<Probe />);
  return result;
}

describe("the eleven-case matrix", () => {
  it("1. plain click pri from soft default adopts, stays asc", () => {
    const r = drive([], (t) => t.getColumn("pri")!.toggleSorting());
    expect(r).toEqual({ sorting: [{ id: "pri", desc: false }], soft: false });
  });

  it("2. plain click fit goes desc first", () => {
    const r = drive(DEFAULT_SORTING, (t) => t.getColumn("fit")!.toggleSorting());
    expect(r.sorting).toEqual([{ id: "fit", desc: true }]);
  });

  it("3. plain click co goes asc — the sortDescFirst trap is handled", () => {
    const r = drive(DEFAULT_SORTING, (t) => t.getColumn("co")!.toggleSorting());
    expect(r.sorting).toEqual([{ id: "co", desc: false }]);
  });

  it("4. shift-click appends a level", () => {
    const r = drive([{ id: "pri", desc: false }], (t) =>
      t.getColumn("fit")!.toggleSorting(undefined, true)
    );
    expect(r.sorting).toEqual([
      { id: "pri", desc: false },
      { id: "fit", desc: true },
    ]);
  });

  it("5. shift-click an existing level flips it", () => {
    const start: SortingState = [
      { id: "pri", desc: false },
      { id: "fit", desc: true },
    ];
    const r = drive(start, (t) => t.getColumn("fit")!.toggleSorting(undefined, true));
    expect(r.sorting).toEqual([
      { id: "pri", desc: false },
      { id: "fit", desc: false },
    ]);
  });

  it("6. third shift-click removes it", () => {
    const start: SortingState = [
      { id: "pri", desc: false },
      { id: "fit", desc: false },
    ];
    const r = drive(start, (t) => t.getColumn("fit")!.toggleSorting(undefined, true));
    expect(r.sorting).toEqual([{ id: "pri", desc: false }]);
  });

  it("7. removing the last level snaps back to soft pri asc", () => {
    const r = drive([{ id: "fit", desc: true }], (t) => removeLevel(t, "fit"));
    expect(r).toEqual({ sorting: DEFAULT_SORTING, soft: true });
  });

  it("8. + then by… builds Posted -> Priority entirely through the dropdown", () => {
    // First pick, from the soft default: replaces, becomes the real choice.
    const first = drive(DEFAULT_SORTING, (t) => addLevel(t, "days", true));
    expect(first).toEqual({ sorting: [{ id: "days", desc: false }], soft: false });

    // Second pick, now that soft is false: appends as a tiebreaker.
    const second = drive(first.sorting, (t) => addLevel(t, "pri", first.soft));
    expect(second.sorting).toEqual([
      { id: "days", desc: false },
      { id: "pri", desc: false },
    ]);
  });

  it("9. chip label click flips only its own level", () => {
    const start: SortingState = [
      { id: "days", desc: false },
      { id: "pri", desc: false },
    ];
    const r = drive(start, (t) => flipLevel(t, "days"));
    // days flipped; pri untouched, and still in the same position.
    expect(r.sorting).toEqual([
      { id: "days", desc: true },
      { id: "pri", desc: false },
    ]);
  });

  it("10. × removes only its own level", () => {
    const start: SortingState = [
      { id: "days", desc: false },
      { id: "pri", desc: false },
      { id: "fit", desc: true },
    ];
    const r = drive(start, (t) => removeLevel(t, "pri"));
    expect(r.sorting).toEqual([
      { id: "days", desc: false },
      { id: "fit", desc: true },
    ]);
  });

  it("11. reset sort appears only when not the soft default", () => {
    // Rendered directly, not inferred from resolveSorting alone -- this is
    // the component's own render guard (`{!soft ? <Button>...`), which is
    // the actual new thing 4b adds. sort.test.tsx already covers what `soft`
    // means; this covers what the component DOES with it.
    let markup = "";
    function Probe({ soft }: { soft: boolean }) {
      const table = useReactTable({
        data: ROWS,
        columns: TABLE_COLUMNS,
        getRowId: (r) => r.id,
        state: { sorting: [{ id: "fit", desc: true }] },
        onSortingChange: () => {},
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        sortDescFirst: false,
        enableSortingRemoval: true,
        enableMultiRemove: true,
        maxMultiSortColCount: MAX_SORT_LEVELS,
      });
      return <SortBar table={table} soft={soft} />;
    }
    markup = renderToStaticMarkup(<Probe soft={false} />);
    expect(markup).toContain("Reset sort");

    markup = renderToStaticMarkup(<Probe soft={true} />);
    expect(markup).not.toContain("Reset sort");

    // And reset() itself produces the same state as "never touched" — the
    // mechanism, not just the button's visibility.
    const r = drive([{ id: "fit", desc: true }], (t) => resetSort(t));
    expect(r).toEqual({ sorting: DEFAULT_SORTING, soft: true });
  });

  it("13b: the '+ then by…' select has an accessible name — axe's button-name check caught it bare", () => {
    // The only visible text is its OWN placeholder ("+ then by…"), which
    // disappears the moment a value is chosen — there was nothing else on
    // the page for a <label> to point at, so this needs aria-label
    // specifically, not the htmlFor fix filter-bar.tsx's selects got.
    function Probe() {
      const table = useReactTable({
        data: ROWS,
        columns: TABLE_COLUMNS,
        getRowId: (r) => r.id,
        state: { sorting: DEFAULT_SORTING },
        onSortingChange: () => {},
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        sortDescFirst: false,
        enableSortingRemoval: true,
        enableMultiRemove: true,
        maxMultiSortColCount: MAX_SORT_LEVELS,
      });
      return <SortBar table={table} soft={true} />;
    }
    const markup = renderToStaticMarkup(<Probe />);
    expect(markup).toContain('aria-label="Add a sort column"');
  });

  it("regression: sorting by Status reorders rows", () => {
    const statusRows = [
      row({ id: "a_1", status: "rejected" }),
      row({ id: "a_2" }),
      row({ id: "a_3", status: "interested" }),
    ];
    let order: string[] = [];
    function Probe() {
      const table = useReactTable({
        data: statusRows,
        columns: TABLE_COLUMNS,
        getRowId: (r) => r.id,
        state: { sorting: [{ id: "status", desc: false }] },
        onSortingChange: () => {},
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        sortDescFirst: false,
        enableSortingRemoval: true,
        enableMultiRemove: true,
        maxMultiSortColCount: MAX_SORT_LEVELS,
      });
      order = table.getSortedRowModel().rows.map((r) => r.id);
      return null;
    }
    renderToStaticMarkup(<Probe />);
    expect(order).toEqual(["a_3", "a_1", "a_2"]);
  });
});

/* ─ the pure helpers ────────────────────────────────────────────────────── */

describe("sortWord", () => {
  it("gives every desc-first column (pri, fit, comp, days, status) a real phrase, not A to Z", () => {
    expect(sortWord("pri", false)).toBe("1 first");
    expect(sortWord("pri", true)).toBe("5 first");
    expect(sortWord("fit", false)).toBe("low first");
    expect(sortWord("fit", true)).toBe("high first");
    expect(sortWord("comp", false)).toBe("low first");
    expect(sortWord("comp", true)).toBe("high first");
    expect(sortWord("days", false)).toBe("newest first");
    expect(sortWord("days", true)).toBe("oldest first");
    // status ranks by pipeline position, not alphabet — "A to Z" would be
    // actively misleading copy for a column whose values are "rejected",
    // "applied", "offer"...
    expect(sortWord("status", false)).not.toMatch(/A to Z/);
  });

  it("falls back to A to Z / Z to A for genuinely textual columns", () => {
    expect(sortWord("co", false)).toBe("A to Z");
    expect(sortWord("co", true)).toBe("Z to A");
  });
});

describe("columnLabel", () => {
  it("reads the real header text, so chip labels cannot drift from the table", () => {
    expect(columnLabel("days")).toBe("Posted");
    expect(columnLabel("pri")).toBe("P");
    expect(columnLabel("co")).toBe("Company");
  });
});
