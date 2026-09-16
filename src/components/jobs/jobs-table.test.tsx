// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useScrollToTopOnChange } from "./jobs-table";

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
