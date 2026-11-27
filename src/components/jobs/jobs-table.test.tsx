// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import type { JobWithStatus } from "@/lib/columns";
import { TABLE_COLUMNS } from "./table-columns";
import { JobsTable, useScrollToTopOnChange } from "./jobs-table";
// The Status column is a live picker, which reaches the state action.
vi.mock("@/app/_actions/state", () => ({ applyStatePatches: vi.fn() }));
const { StatusProvider } = await import("@/lib/use-status-store");
const { DEFAULT_STATE } = await import("@/lib/db/schema");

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
  return (
    <StatusProvider initialState={DEFAULT_STATE}>
      <JobsTable table={table} resetScrollOn={ROWS} onRowClick={onRowClick} />
    </StatusProvider>
  );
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
    expect(onRowClick).toHaveBeenCalledWith("a_1", "pointer");
  });

  it("does not fire when the click lands on the status picker", () => {
    const onRowClick = vi.fn();
    const { getAllByRole } = render(<TableProbe onRowClick={onRowClick} />);
    fireEvent.click(getAllByRole("combobox", { name: "Change status" })[0]!);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("does not fire when the click lands on the Company cell's link", () => {
    const onRowClick = vi.fn();
    const { getByRole } = render(<TableProbe onRowClick={onRowClick} />);

    fireEvent.click(getByRole("link", { name: "Acme" }));

    expect(onRowClick).not.toHaveBeenCalled();
  });
});

/**
 * Phase 11a — the keyboard layer, wired into the real `<table>` rather than
 * mocked. `use-row-keyboard-nav.test.ts` covers the DECISION logic in
 * isolation; this is the integration: does pressing a key on a real jsdom
 * element actually move `tabIndex`, `aria-selected` and `document.activeElement`.
 *
 * 30 rows, not 2 — `End` needs to land somewhere OUTSIDE the initially
 * mounted viewport (roughly 500px / 34px-per-row ≈ 15 rows, plus overscan)
 * for `scrollToIndex` to be doing real work rather than a no-op.
 */
const MANY_ROWS = Array.from({ length: 30 }, (_, i) => row({ id: `a_${i}` }));

function KeyboardProbe({
  onRowClick,
  onEscape,
}: {
  onRowClick: (id: string) => void;
  onEscape?: () => void;
}) {
  const table = useReactTable({
    data: MANY_ROWS,
    columns: TABLE_COLUMNS,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
  });
  return (
    <>
      {/* Stands in for `FilterBar`'s real search input — a sibling in
          `JobsView`, not a descendant of `JobsTable`, which is exactly why
          the hook reaches it by id rather than a prop-drilled ref. */}
      <input id="job-search" aria-label="search" />
      <StatusProvider initialState={DEFAULT_STATE}>
        <JobsTable table={table} resetScrollOn={MANY_ROWS} onRowClick={onRowClick} onEscape={onEscape} />
      </StatusProvider>
    </>
  );
}

describe("JobsTable keyboard navigation", () => {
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

  it("marks the grid explicitly — display:flex/grid strips the implicit table-part roles", () => {
    const { container } = render(<KeyboardProbe onRowClick={vi.fn()} />);
    expect(container.querySelector('[role="grid"]')).toBeTruthy();
    expect(container.querySelector('[role="columnheader"]')).toBeTruthy();
    expect(container.querySelectorAll('[role="row"]').length).toBeGreaterThan(1);
    expect(container.querySelectorAll('[role="gridcell"]').length).toBeGreaterThan(0);
  });

  it("row 0 is the only tab stop on mount, and is marked selected", () => {
    const { container } = render(<KeyboardProbe onRowClick={vi.fn()} />);
    const rows = container.querySelectorAll('[data-index]');
    expect(rows[0]).toHaveAttribute("tabindex", "0");
    expect(rows[0]).toHaveAttribute("aria-selected", "true");
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]).toHaveAttribute("tabindex", "-1");
      expect(rows[i]).toHaveAttribute("aria-selected", "false");
    }
  });

  it("ArrowDown moves the roving tabindex to the next row and focuses it", async () => {
    const { container } = render(<KeyboardProbe onRowClick={vi.fn()} />);
    const scrollContainer = container.querySelector('[data-index]')!.closest(".overflow-y-auto")!;

    await act(async () => {
      fireEvent.keyDown(scrollContainer, { key: "ArrowDown" });
      await new Promise((r) => requestAnimationFrame(r));
    });

    const row1 = container.querySelector('[data-index="1"]');
    expect(row1).toHaveAttribute("tabindex", "0");
    expect(row1).toHaveAttribute("aria-selected", "true");
    expect(container.querySelector('[data-index="0"]')).toHaveAttribute("tabindex", "-1");
    expect(document.activeElement).toBe(row1);
  });

  it("Enter on the active row opens it, same as a click", async () => {
    const onRowClick = vi.fn();
    const { container } = render(<KeyboardProbe onRowClick={onRowClick} />);
    const scrollContainer = container.querySelector('[data-index]')!.closest(".overflow-y-auto")!;

    fireEvent.keyDown(scrollContainer, { key: "Enter" });
    expect(onRowClick).toHaveBeenCalledWith("a_0", "keyboard");
  });

  it("End does not throw when the target row is outside the mounted range", async () => {
    // What is NOT asserted here: that row 29 actually mounts afterward.
    // jsdom has no scroll physics (bug #81) — `scrollToIndex` sets
    // `scrollTop`, and jsdom never fires the `scroll` event that would make
    // the virtualizer recompute its visible range, so the DOM never
    // actually updates in this environment even though a real browser does
    // (verified live — see phase-11a's annotations). The computation itself
    // — clamp to `rowCount - 1`, call `scrollToIndex` with it, schedule a
    // focus for after the frame — is already proven against a MOCKED
    // scrollToIndex in `use-row-keyboard-nav.test.ts`; what is worth an
    // integration test is only that wiring it to the REAL virtualizer
    // doesn't throw when the target isn't already on screen.
    const { container } = render(<KeyboardProbe onRowClick={vi.fn()} />);
    const scrollContainer = container.querySelector('[data-index]')!.closest(".overflow-y-auto")!;
    expect(container.querySelector('[data-index="29"]')).toBeNull();

    await act(async () => {
      fireEvent.keyDown(scrollContainer, { key: "End" });
      await new Promise((r) => requestAnimationFrame(r));
    });
    // Reaching here at all is the assertion — a thrown error inside the
    // keydown handler or the scheduled rAF would fail the test.
  });

  it("'/' focuses the search input, wherever it lives in the tree", () => {
    const { container, getByLabelText } = render(<KeyboardProbe onRowClick={vi.fn()} />);
    const scrollContainer = container.querySelector('[data-index]')!.closest(".overflow-y-auto")!;

    fireEvent.keyDown(scrollContainer, { key: "/" });
    expect(document.activeElement).toBe(getByLabelText("search"));
  });

  it("Escape calls onEscape", () => {
    const onEscape = vi.fn();
    const { container } = render(<KeyboardProbe onRowClick={vi.fn()} onEscape={onEscape} />);
    const scrollContainer = container.querySelector('[data-index]')!.closest(".overflow-y-auto")!;

    fireEvent.keyDown(scrollContainer, { key: "Escape" });
    expect(onEscape).toHaveBeenCalledTimes(1);
  });
});
