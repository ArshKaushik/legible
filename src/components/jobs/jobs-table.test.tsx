// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import type { JobWithStatus } from "@/lib/columns";
import { TABLE_COLUMNS } from "./table-columns";
import { JobsTable, useScrollToTopOnChange } from "./jobs-table";

/**
 * `useScrollToTopOnChange` against a mock `{ scrollToOffset }`, not a real
 * `useVirtualizer` instance. jsdom has no layout engine — a probe confirmed
 * `virtualizer.scrollToOffset(0)` does not move a real, manually-set
 * `scrollTop` there at all — so this tests the DECISION (call it exactly
 * when `dep`'s reference changes, skip the first render), which is the
 * actual logic 7b adds, independent of whether a real browser's scroll
 * physics happen to cooperate in this environment.
 */

afterEach(() => cleanup());

function Probe({ dep }: { dep: unknown }) {
  const virtualizer = Probe.spy;
  useScrollToTopOnChange(virtualizer, dep);
  return null;
}
Probe.spy = { scrollToOffset: vi.fn() };

describe("useScrollToTopOnChange", () => {
  it("does not scroll on the very first render", () => {
    const spy = { scrollToOffset: vi.fn() };
    Probe.spy = spy;
    render(<Probe dep="a" />);
    expect(spy.scrollToOffset).not.toHaveBeenCalled();
  });

  it("scrolls to top when the dependency's reference changes", () => {
    const spy = { scrollToOffset: vi.fn() };
    Probe.spy = spy;
    const { rerender } = render(<Probe dep={["a"]} />);
    expect(spy.scrollToOffset).not.toHaveBeenCalled();

    act(() => rerender(<Probe dep={["b"]} />));
    expect(spy.scrollToOffset).toHaveBeenCalledTimes(1);
    expect(spy.scrollToOffset).toHaveBeenCalledWith(0);
  });

  it("does NOT scroll when the dependency's reference is unchanged", () => {
    // The whole mechanism: a sort-only update re-renders JobsTable with the
    // SAME `data` array reference (TanStack sorts downstream of it), so a
    // rerender that reuses the identical reference must not reset scroll.
    const spy = { scrollToOffset: vi.fn() };
    Probe.spy = spy;
    const sameArray = ["a", "b"];
    const { rerender } = render(<Probe dep={sameArray} />);

    act(() => rerender(<Probe dep={sameArray} />));
    expect(spy.scrollToOffset).not.toHaveBeenCalled();
  });

  it("scrolls again on a second, different reference change", () => {
    const spy = { scrollToOffset: vi.fn() };
    Probe.spy = spy;
    const { rerender } = render(<Probe dep={1} />);

    act(() => rerender(<Probe dep={2} />));
    act(() => rerender(<Probe dep={3} />));
    expect(spy.scrollToOffset).toHaveBeenCalledTimes(2);
  });
});

/**
 * The `closest("a, button")` guard on `TableRow`'s `onClick` — same fixture
 * shape as `sort-bar.test.tsx`'s `row()`, but rendered for real (not
 * `renderToStaticMarkup`) since a click needs a live jsdom event, and one
 * row has a `url` so its Company cell renders the real `<a>` the guard
 * exists for.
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

const ROWS = [row({ id: "a_1", url: "https://example.com/a_1" }), row({ id: "a_2" })];

function TableProbe({ onRowClick }: { onRowClick: (id: string) => void }) {
  const table = useReactTable({
    data: ROWS,
    columns: TABLE_COLUMNS,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
  });
  return <JobsTable table={table} resetScrollOn={ROWS} onRowClick={onRowClick} />;
}

describe("JobsTable row click", () => {
  // `@tanstack/react-virtual` reads the scroll container's `offsetHeight`
  // once, synchronously, even with no `ResizeObserver` (jsdom has none) — a
  // real probe confirmed jsdom's default of 0 makes it compute an empty
  // visible range, so every row silently fails to render. Overriding the
  // prototype getter is the whole fix; it's scoped to this describe via
  // beforeAll/afterAll since the scroll tests above never touch a real DOM.
  let restoreOffsetHeight: () => void;
  beforeAll(() => {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      value: 500,
    });
    restoreOffsetHeight = () => {
      if (descriptor) Object.defineProperty(HTMLElement.prototype, "offsetHeight", descriptor);
    };
  });
  afterAll(() => restoreOffsetHeight());

  it("calls onRowClick with the row's id when a row is clicked", () => {
    const onRowClick = vi.fn();
    const { container } = render(<TableProbe onRowClick={onRowClick} />);

    const rows = container.querySelectorAll("[data-index]");
    expect(rows.length).toBeGreaterThan(0);
    fireEvent.click(rows[0]!);

    expect(onRowClick).toHaveBeenCalledTimes(1);
    expect(onRowClick).toHaveBeenCalledWith("a_1");
  });

  it("does not fire when the click lands on the Company cell's link", () => {
    const onRowClick = vi.fn();
    const { getByRole } = render(<TableProbe onRowClick={onRowClick} />);

    fireEvent.click(getByRole("link", { name: "Acme" }));

    expect(onRowClick).not.toHaveBeenCalled();
  });
});
