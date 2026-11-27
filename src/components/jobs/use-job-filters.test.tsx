// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Facets } from "@/lib/job";
import { FilterBar } from "./filter-bar";
import { useJobFilters } from "./use-job-filters";

/**
 * The URL-sync half of 5b: throttling, clearOnDefault, and reset. Kept
 * separate from `filter-bar.test.tsx`'s render-only assertions — see that
 * file's doc comment and bug report #64.
 *
 * Every state transition here is a SINGLE `await act(async () => {...})`
 * call with the `setFilters` call and its settle-wait both inside it,
 * never two separate `act()` calls back to back for one transition. That
 * was the actual fix: splitting a transition into `act(() => setFilters())`
 * followed by a second, separate `await act(async () => { await sleep })`
 * produced a later test in the same file whose Probe component never
 * committed its first render at all (`waitFor` timed out, nothing thrown).
 * Collapsing each transition into one `act()` call resolved it completely.
 */

afterEach(() => cleanup());

const FACETS: Facets = {
  fam: ["product", "engineering"],
  arch: ["A", "B", "C", "D", "E", "F"],
  sen: ["mid", "senior"],
  plat: ["greenhouse", "ashby"],
  fric: ["low", "medium", "high"],
  live: ["live", "closed", "unverified"],
  kind: ["full-time", "internship"],
  spons: ["unstated", "explicit-yes"],
};

function renderBar(searchParams?: string) {
  const onUrlUpdate = vi.fn();
  const utils = render(<FilterBar facets={FACETS} />, {
    wrapper: ({ children }) => (
      <NuqsTestingAdapter hasMemory searchParams={searchParams} onUrlUpdate={onUrlUpdate}>
        {children}
      </NuqsTestingAdapter>
    ),
  });
  return { ...utils, onUrlUpdate };
}

/** Past the longest throttle in play (`fit`'s 200ms) with margin. */
const SETTLE_MS = 300;

describe("defaults are omitted from the URL", () => {
  it("a fresh load with no interaction writes nothing", async () => {
    const { onUrlUpdate } = renderBar();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 350));
    });
    expect(onUrlUpdate).not.toHaveBeenCalled();
  });

  it("changing fit off its default writes only that key", async () => {
    let setFilters!: ReturnType<typeof useJobFilters>[1];
    function Probe() {
      const [, sf] = useJobFilters(FACETS);
      setFilters = sf;
      return null;
    }
    const onUrlUpdate = vi.fn();
    render(
      <NuqsTestingAdapter hasMemory onUrlUpdate={onUrlUpdate}>
        <Probe />
      </NuqsTestingAdapter>
    );

    await act(async () => {
      setFilters({ fit: 90 });
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });

    const last = onUrlUpdate.mock.calls.at(-1)![0];
    expect(last.queryString).toBe("?fit=90");
  });

  it("returning a value to its default removes it from the URL again", async () => {
    let setFilters!: ReturnType<typeof useJobFilters>[1];
    function Probe() {
      const [, sf] = useJobFilters(FACETS);
      setFilters = sf;
      return null;
    }
    const onUrlUpdate = vi.fn();
    render(
      <NuqsTestingAdapter hasMemory onUrlUpdate={onUrlUpdate}>
        <Probe />
      </NuqsTestingAdapter>
    );

    await act(async () => {
      setFilters({ live: "closed" });
      await new Promise((r) => setTimeout(r, SETTLE_MS));
      setFilters({ live: "live" }); // back to the parser default
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });

    const last = onUrlUpdate.mock.calls.at(-1)![0];
    expect(last.queryString).toBe("");
  });

  it("reset filters (setFilters(null)) clears every key at once", async () => {
    // Reset moved from the filter bar to the count line (2026-11-26), whose
    // button calls exactly this; the hook is what is under test here.
    let setFilters!: ReturnType<typeof useJobFilters>[1];
    function Probe() {
      const [, sf] = useJobFilters(FACETS);
      setFilters = sf;
      return null;
    }
    const onUrlUpdate = vi.fn();
    render(
      <NuqsTestingAdapter hasMemory searchParams="?fit=90&live=closed&hideDone=true" onUrlUpdate={onUrlUpdate}>
        <Probe />
      </NuqsTestingAdapter>
    );

    await act(async () => {
      setFilters(null);
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });

    const last = onUrlUpdate.mock.calls.at(-1)![0];
    expect(last.queryString).toBe("");
  });
});

describe("the search input keeps focus and caret through five keystrokes", () => {
  it("does not lose focus or jump the caret while typing", async () => {
    const user = userEvent.setup();
    renderBar();
    const input = screen.getByPlaceholderText(/title, company, description/i) as HTMLInputElement;

    input.focus();
    for (const char of "figma") {
      await act(async () => {
        await user.type(input, char);
      });
      expect(document.activeElement).toBe(input);
      expect(input.selectionStart).toBe(input.value.length);
    }
    expect(input.value).toBe("figma");
  });
});
