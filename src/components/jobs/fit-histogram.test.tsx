// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Facets } from "@/lib/job";
import { FitHistogram } from "./fit-histogram";

/**
 * Phase 12b — click and drag write `fit` through the SAME nuqs key the
 * slider uses. `ChartContainer`'s `ResponsiveContainer` falls back to its
 * `initialDimension` prop (320×200) under jsdom's zero real layout, which is
 * enough for Recharts to compute real bar geometry and render actual SVG
 * shapes — confirmed by probing before writing these, rather than assuming
 * a chart "just works" in jsdom the way the virtualizer table very much did
 * not (bug #87). No `offsetHeight` override needed here, unlike that file.
 *
 * `.recharts-bar-rectangle` is Recharts' own class on each bar's rendered
 * shape — one per bucket, 20 total (`BUCKET_MAX / BUCKET_SIZE`).
 */

afterEach(() => cleanup());

const FACETS: Facets = {
  fam: [], arch: [], sen: [], plat: [], fric: [], live: [], kind: [], spons: [],
};

/** 0..99, one fit value per integer — bucket i (0-indexed) gets ~5 rows. */
const FITS = Array.from({ length: 100 }, (_, i) => i);

/** Past the shared `fit` throttle (200ms), with margin. */
const SETTLE_MS = 300;

function renderChart(searchParams?: string) {
  const onUrlUpdate = vi.fn();
  const utils = render(<FitHistogram fits={FITS} facets={FACETS} />, {
    wrapper: ({ children }) => (
      <NuqsTestingAdapter hasMemory searchParams={searchParams} onUrlUpdate={onUrlUpdate}>
        {children}
      </NuqsTestingAdapter>
    ),
  });
  const bars = () => utils.container.querySelectorAll(".recharts-bar-rectangle");
  return { ...utils, onUrlUpdate, bars };
}

describe("click sets fit", () => {
  it("mousedown on a bucket writes ITS bucket value, not an arbitrary one", async () => {
    const { bars, onUrlUpdate } = renderChart();
    // Bucket index 15 (0-indexed) is [75, 80) — bucket value 75.
    await act(async () => {
      fireEvent.mouseDown(bars()[15]!);
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });
    expect(onUrlUpdate.mock.calls.at(-1)![0].queryString).toBe("?fit=75");
  });

  it("clicking a different bucket overwrites the previous value, never adds to it", async () => {
    const { bars, onUrlUpdate } = renderChart();
    await act(async () => {
      fireEvent.mouseDown(bars()[15]!); // 75
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });
    await act(async () => {
      fireEvent.mouseUp(bars()[15]!);
      fireEvent.mouseDown(bars()[2]!); // 10
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });
    expect(onUrlUpdate.mock.calls.at(-1)![0].queryString).toBe("?fit=10");
  });

  it("clicking bucket 60 removes fit from the URL — it is the parser's own default", async () => {
    const { bars, onUrlUpdate } = renderChart("?fit=80");
    await act(async () => {
      fireEvent.mouseDown(bars()[12]!); // bucket 60, the filters' own default
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });
    expect(onUrlUpdate.mock.calls.at(-1)![0].queryString).toBe("");
  });

  it("clicking bucket 0 DOES write to the URL — 0 is a real value, not the default", async () => {
    const { bars, onUrlUpdate } = renderChart();
    await act(async () => {
      fireEvent.mouseDown(bars()[0]!);
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });
    expect(onUrlUpdate.mock.calls.at(-1)![0].queryString).toBe("?fit=0");
  });
});

describe("drag sets fit continuously", () => {
  it("mousemove while the button is down keeps updating fit", async () => {
    // Each step gets its OWN `act()` — React's synthetic event dispatch
    // commits the `dragging` state update synchronously within an `act`
    // call, but three `fireEvent`s crammed into ONE `act` fired before that
    // commit was observed to only apply the very first (a real difference
    // measured here, not assumed — the fix is exactly this restructuring).
    const { bars, onUrlUpdate } = renderChart();
    await act(async () => {
      fireEvent.mouseDown(bars()[5]!); // start the drag at 25
    });
    await act(async () => {
      fireEvent.mouseMove(bars()[10]!); // drag to 50
    });
    await act(async () => {
      fireEvent.mouseMove(bars()[19]!); // drag to 95
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });
    // Leading + trailing throttle, same as the slider's own drag: not
    // every intermediate value necessarily reaches the URL, but the FINAL
    // one always does.
    expect(onUrlUpdate.mock.calls.at(-1)![0].queryString).toBe("?fit=95");
  });

  it("mousemove WITHOUT a prior mousedown does nothing — hovering must not filter", async () => {
    const { bars, onUrlUpdate } = renderChart();
    await act(async () => {
      fireEvent.mouseMove(bars()[15]!);
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });
    expect(onUrlUpdate).not.toHaveBeenCalled();
  });

  it("a mouseup ANYWHERE on window ends the drag, even off the chart", async () => {
    const { bars, onUrlUpdate } = renderChart();
    await act(async () => {
      fireEvent.mouseDown(bars()[5]!); // 25
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });
    onUrlUpdate.mockClear();

    // Release on window itself, not on any bar — simulates dragging past
    // the chart's own edge before letting go.
    await act(async () => {
      fireEvent.mouseUp(window);
    });
    await act(async () => {
      // A later hover, button already up, must NOT resume the drag —
      // this is the bug a chart-only `mouseup` listener would miss.
      fireEvent.mouseMove(bars()[18]!);
      await new Promise((r) => setTimeout(r, SETTLE_MS));
    });
    expect(onUrlUpdate).not.toHaveBeenCalled();
  });
});

describe("shares state with the slider", () => {
  it("reads the threshold from the URL, the same key the slider writes", () => {
    // Scoped to the claim paragraph specifically — the table-view disclosure
    // (13b) added a second "fit ≥ 80" mention in its own sr-only caption,
    // which made a bare `getByText` ambiguous.
    const { container } = renderChart("?fit=80");
    expect(container.querySelector("figure > p")).toHaveTextContent(/fit ≥ 80/);
  });

  it("the claim's excluded count reflects the CURRENT threshold from the URL", () => {
    // 40 of the 100 fits (0..39) are below 40.
    const { getByText } = renderChart("?fit=40");
    expect(getByText(/excludes 40 of 100/)).toBeInTheDocument();
  });
});
