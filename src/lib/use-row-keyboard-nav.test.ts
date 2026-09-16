// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRowKeyboardNav, type RowKeyboardNavConfig } from "./use-row-keyboard-nav";

/**
 * Uses `renderHook`, not this codebase's usual "Probe" component
 * (`use-job-detail.test.tsx` and friends) — the first use here, and
 * deliberately so: `.test.ts`, not `.test.tsx`, per the phase spec. There is
 * nothing worth rendering to the DOM to test this hook's actual job, which
 * is deciding an index and calling injected callbacks — the DOM interaction
 * (`.focus()`, `:focus-visible`) lives entirely in the caller-supplied
 * `getRowElement`/`scrollToIndex`, which are mocked below.
 *
 * `requestAnimationFrame` is stubbed to run its callback synchronously —
 * jsdom ships a real one, but leaving it real would mean every assertion on
 * `getRowElement`/`.focus()` needs an extra `await` for a frame that never
 * paints anything in this environment anyway.
 */

function key(k: string, target?: Partial<HTMLElement>): KeyboardEvent {
  return {
    key: k,
    preventDefault: vi.fn(),
    target: (target ?? document.createElement("tr")) as EventTarget,
  } as unknown as KeyboardEvent;
}

function setup(overrides: Partial<RowKeyboardNavConfig> = {}) {
  const scrollToIndex = vi.fn();
  const onActivate = vi.fn();
  const onEscape = vi.fn();
  const onFocusSearch = vi.fn();
  const focusSpy = vi.fn();
  const getRowElement = vi.fn((index: number) => ({ focus: focusSpy, __index: index }) as unknown as HTMLElement);

  const config: RowKeyboardNavConfig = {
    rowCount: 10,
    pageSize: 4,
    scrollToIndex,
    getRowElement,
    onActivate,
    onEscape,
    onFocusSearch,
    ...overrides,
  };

  const view = renderHook((props: RowKeyboardNavConfig) => useRowKeyboardNav(props), {
    initialProps: config,
  });

  return { view, scrollToIndex, onActivate, onEscape, onFocusSearch, focusSpy, getRowElement, config };
}

beforeEach(() => {
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    cb(0);
    return 0;
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("movement", () => {
  it("starts at row 0", () => {
    const { view } = setup();
    expect(view.result.current.activeIndex).toBe(0);
  });

  it("ArrowDown and 'j' both move to the next row", () => {
    const { view } = setup();
    act(() => view.result.current.onKeyDown(key("ArrowDown") as never));
    expect(view.result.current.activeIndex).toBe(1);
    act(() => view.result.current.onKeyDown(key("j") as never));
    expect(view.result.current.activeIndex).toBe(2);
  });

  it("ArrowUp and 'k' both move to the previous row", () => {
    const { view } = setup();
    act(() => view.result.current.onKeyDown(key("End") as never));
    act(() => view.result.current.onKeyDown(key("ArrowUp") as never));
    expect(view.result.current.activeIndex).toBe(8);
    act(() => view.result.current.onKeyDown(key("k") as never));
    expect(view.result.current.activeIndex).toBe(7);
  });

  it("does not move past the last row, and does not wrap", () => {
    const { view, scrollToIndex } = setup({ rowCount: 3 });
    act(() => view.result.current.onKeyDown(key("End") as never));
    scrollToIndex.mockClear();
    act(() => view.result.current.onKeyDown(key("ArrowDown") as never));
    expect(view.result.current.activeIndex).toBe(2);
    // Clamped to the SAME index as before, never past it and never to 0.
    expect(scrollToIndex).toHaveBeenCalledWith(2, { align: "auto" });
  });

  it("does not move before row 0, and does not wrap to the last row", () => {
    const { view, scrollToIndex } = setup();
    act(() => view.result.current.onKeyDown(key("ArrowUp") as never));
    expect(view.result.current.activeIndex).toBe(0);
    expect(scrollToIndex).toHaveBeenCalledWith(0, { align: "auto" });
  });

  it("does nothing at all when there are no rows", () => {
    const { view, scrollToIndex, onActivate } = setup({ rowCount: 0 });
    act(() => view.result.current.onKeyDown(key("ArrowDown") as never));
    act(() => view.result.current.onKeyDown(key("Enter") as never));
    expect(scrollToIndex).not.toHaveBeenCalled();
    // Activating row -1 of an empty table would be a real bug — nothing to open.
    expect(onActivate).not.toHaveBeenCalled();
  });

  it("Home jumps to the first row, End to the last", () => {
    const { view } = setup();
    act(() => view.result.current.onKeyDown(key("End") as never));
    expect(view.result.current.activeIndex).toBe(9);
    act(() => view.result.current.onKeyDown(key("Home") as never));
    expect(view.result.current.activeIndex).toBe(0);
  });

  it("PageDown/PageUp jump by pageSize, clamped at the edges", () => {
    const { view } = setup({ rowCount: 10, pageSize: 4 });
    act(() => view.result.current.onKeyDown(key("PageDown") as never));
    expect(view.result.current.activeIndex).toBe(4);
    act(() => view.result.current.onKeyDown(key("PageDown") as never));
    expect(view.result.current.activeIndex).toBe(8);
    // A third page-down would land on 12; clamp to the last row (9).
    act(() => view.result.current.onKeyDown(key("PageDown") as never));
    expect(view.result.current.activeIndex).toBe(9);
    act(() => view.result.current.onKeyDown(key("PageUp") as never));
    expect(view.result.current.activeIndex).toBe(5);
  });

  it("treats a pageSize of 0 as a page of at least 1 row", () => {
    // A momentarily-empty virtualiser range (e.g. mid-resize) should not
    // make Page Down a no-op.
    const { view } = setup({ pageSize: 0 });
    act(() => view.result.current.onKeyDown(key("PageDown") as never));
    expect(view.result.current.activeIndex).toBe(1);
  });

  it("scrolls to every new index with align: auto, and focuses the row after the frame", () => {
    const { view, scrollToIndex, getRowElement, focusSpy } = setup();
    act(() => view.result.current.onKeyDown(key("ArrowDown") as never));
    expect(scrollToIndex).toHaveBeenCalledWith(1, { align: "auto" });
    expect(getRowElement).toHaveBeenCalledWith(1);
    expect(focusSpy).toHaveBeenCalledTimes(1);
  });

  it("calls preventDefault for every navigation key, so the page itself never scrolls", () => {
    const { view } = setup();
    for (const k of ["ArrowDown", "ArrowUp", "Home", "End", "PageDown", "PageUp"]) {
      const e = key(k);
      act(() => view.result.current.onKeyDown(e as never));
      expect(e.preventDefault).toHaveBeenCalled();
    }
  });
});

describe("activation", () => {
  it("Enter and Space call onActivate with the active index", () => {
    const { view, onActivate } = setup();
    act(() => view.result.current.onKeyDown(key("ArrowDown") as never));
    act(() => view.result.current.onKeyDown(key("Enter") as never));
    expect(onActivate).toHaveBeenCalledWith(1);
    act(() => view.result.current.onKeyDown(key(" ") as never));
    expect(onActivate).toHaveBeenCalledTimes(2);
  });

  it("does NOT activate when the key lands on a nested link or button", () => {
    // The Company cell's link needs its own native Enter behaviour, not a
    // hijacked panel-open — same guard the mouse `onClick` handler applies.
    const { view, onActivate } = setup();
    const link = document.createElement("a");
    act(() => view.result.current.onKeyDown(key("Enter", link) as never));
    expect(onActivate).not.toHaveBeenCalled();
  });

  it("still activates when the target is the row itself, not a descendant", () => {
    const { view, onActivate } = setup();
    const row = document.createElement("tr");
    act(() => view.result.current.onKeyDown(key("Enter", row) as never));
    expect(onActivate).toHaveBeenCalledWith(0);
  });
});

describe("escape and search", () => {
  it("Escape calls onEscape", () => {
    const { view, onEscape } = setup();
    act(() => view.result.current.onKeyDown(key("Escape") as never));
    expect(onEscape).toHaveBeenCalledTimes(1);
  });

  it("does not throw when onEscape is not supplied", () => {
    const { view } = setup({ onEscape: undefined });
    expect(() => act(() => view.result.current.onKeyDown(key("Escape") as never))).not.toThrow();
  });

  it("'/' calls onFocusSearch and prevents the default (which would type the character)", () => {
    const { view, onFocusSearch } = setup();
    const e = key("/");
    act(() => view.result.current.onKeyDown(e as never));
    expect(onFocusSearch).toHaveBeenCalledTimes(1);
    expect(e.preventDefault).toHaveBeenCalled();
  });
});

describe("rowCount and resetOn", () => {
  it("clamps the active index down when the row count shrinks under it", () => {
    const { view, config } = setup({ rowCount: 10 });
    act(() => view.result.current.onKeyDown(key("End") as never)); // -> 9
    act(() => view.rerender({ ...config, rowCount: 3 }));
    expect(view.result.current.activeIndex).toBe(2);
  });

  it("leaves the active index alone when the row count grows or stays put", () => {
    const { view, config } = setup({ rowCount: 10 });
    act(() => view.result.current.onKeyDown(key("ArrowDown") as never)); // -> 1
    act(() => view.rerender({ ...config, rowCount: 20 }));
    expect(view.result.current.activeIndex).toBe(1);
  });

  it("resets to 0 when resetOn's identity changes", () => {
    const filtersA = {};
    const { view, config } = setup({ resetOn: filtersA });
    act(() => view.result.current.onKeyDown(key("End") as never)); // -> 9
    act(() => view.rerender({ ...config, resetOn: {} }));
    expect(view.result.current.activeIndex).toBe(0);
  });

  it("does NOT reset on the first render, even though resetOn has no prior value to compare against", () => {
    const { view } = setup({ resetOn: { a: 1 } });
    // If the very first render counted as "changed", this would already be
    // 0 — which it is anyway at rowCount>0, so move first to make a false
    // "reset happened" detectable.
    act(() => view.result.current.onKeyDown(key("ArrowDown") as never));
    expect(view.result.current.activeIndex).toBe(1);
  });

  it("rerendering with the SAME resetOn reference does not reset", () => {
    const filters = {};
    const { view, config } = setup({ resetOn: filters });
    act(() => view.result.current.onKeyDown(key("ArrowDown") as never)); // -> 1
    act(() => view.rerender({ ...config, resetOn: filters }));
    expect(view.result.current.activeIndex).toBe(1);
  });
});
