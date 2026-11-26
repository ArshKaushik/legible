"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
  type BarRectangleItem,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Figure } from "@/components/viz/figure";
import { BUCKET_SIZE, countExcluded, fitBuckets } from "@/lib/fit-buckets";
import type { Facets } from "@/lib/job";
import { useJobFilters } from "./use-job-filters";

/**
 * "What you are cutting" — the one genuinely new chart on the board, and the
 * obvious missing one given the whole premise is a fit score (master plan,
 * phase 12).
 *
 * `fits` must already have every OTHER filter applied but NOT the fit
 * threshold itself — `JobsView` computes this by calling `rowPasses` with
 * `filters.fit` forced to 0, which is what makes the excluded bars visible
 * at all. Bucketing and the threshold split are `@/lib/fit-buckets`, pure
 * and unit-tested; this file is only the chart.
 *
 * Ordered, not categorical — the two groups are "clears the bar" and
 * "doesn't", not two unrelated series — so this uses lightness rather than
 * hue, which is all the neutral palette offers and is the correct tool here
 * regardless: assigning two chart hues would imply the split is categorical
 * when it is really one scale cut at a point.
 *
 * Brushable (12b): click or drag across the bars to set `fit` — through
 * `useJobFilters` called HERE, independently of `FilterBar`'s own call,
 * exactly like `FilterBar` and `JobsView` already each call it separately
 * (`use-job-filters.ts`'s own doc comment). nuqs keeps every subscriber to
 * the same key in sync through the URL, so the slider and this chart share
 * one source of truth without either taking a prop from the other, and the
 * slider's own `throttle(200)` on `fit` (declared once, in the parser)
 * applies here for free — there is nothing left for THIS file to throttle.
 * The slider itself is untouched and stays the keyboard-reachable path to
 * every value; this is a second way to reach the same state, not a
 * replacement.
 */
/**
 * `theme`, not a flat `color` — `--chart-1` (0.87 lightness) and `--chart-4`
 * (0.371) are IDENTICAL values in `:root` and `.dark` (measured directly:
 * `getComputedStyle` on a rendered bar returns the same two `lab()` values
 * in both modes). A neutral palette with no hue to fall back on means
 * "prominent" is whichever value has more contrast against the CURRENT
 * background, and that flips between modes — `--chart-4` reads as the bold
 * one on white and nearly vanishes on near-black, `--chart-1` does the
 * reverse. Without this split, a straight light-mode-correct assignment
 * makes "at or above" (what survives the cut) the least visible bars on the
 * page in dark mode, and "below" (what is excluded) the brightest thing in
 * the chart — inverting the exact claim the chart exists to make. This is
 * the same class of bug 13b's dark-mode pass already found and fixed once
 * in the priority ramp, for the identical reason: an ordered pair of
 * absolute lightness steps does not stay correctly ordered against a
 * background that itself inverts.
 *
 * Unslop pass (2026-11-25): both bar tones stepped back one notch —
 * "above" is the mid-grey `--chart-2` in both modes, "below" is `--chart-1`
 * on light and `--chart-5` on dark — because full-strength bars were the
 * heaviest ink on the screen, louder than the table they summarise. Full
 * foreground is now reserved for the cut line alone (the `ReferenceLine`
 * below), so the threshold leads and the bars support it. The ordering
 * rule above still holds: "above" has more contrast than "below" in each
 * mode.
 */
const config = {
  above: {
    label: "at or above threshold",
    theme: { light: "var(--chart-2)", dark: "var(--chart-2)" },
  },
  below: {
    label: "below threshold",
    theme: { light: "var(--chart-1)", dark: "var(--chart-5)" },
  },
} satisfies ChartConfig;

export function FitHistogram({
  fits,
  facets,
}: {
  /** Every row's `fit`, with every filter but the fit threshold applied. */
  fits: readonly number[];
  facets: Facets;
}) {
  // A SECOND, independent subscriber to the same nuqs keys `FilterBar`
  // reads — see this file's own doc comment and `use-job-filters.ts`'s.
  // `filters.fit`'s throttle(200) is declared once, on the parser, so
  // every write through this hook already gets it; there is nothing left
  // for this component to throttle itself.
  const [filters, setFilters] = useJobFilters(facets);
  const threshold = filters.fit;

  // `mid` places each bar over the middle of its range, so the 60 tick sits
  // on the boundary between 55–60 and 60–65 rather than under the 60–65 bar,
  // and the cut line drawn at `threshold` falls exactly between the bars it
  // separates. Click handling still reads `bucket`, which is unchanged.
  const buckets = fitBuckets(fits, threshold).map((b) => ({
    ...b,
    mid: b.bucket + BUCKET_SIZE / 2,
  }));
  const excluded = countExcluded(fits, threshold);

  // Tracks a real DRAG (mouse button held), not merely hovering — a plain
  // hover-to-read-the-tooltip must never move the filter. `onMouseDown`
  // both starts the drag AND applies the click's own value, which is what
  // makes a plain click (down, then up with no movement) work with no
  // separate `onClick` handler needed.
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    if (!dragging) return;
    // A `mouseup` on `window`, not just on the chart: releasing the button
    // after dragging PAST the chart's own edge must still end the drag —
    // without this, `dragging` would stay stuck `true`, and the next
    // plain hover back over the bars (mouse button already up) would
    // silently start moving the filter again.
    const stop = () => setDragging(false);
    window.addEventListener("mouseup", stop);
    return () => window.removeEventListener("mouseup", stop);
  }, [dragging]);

  const applyBucket = (item: BarRectangleItem) => {
    const bucket = item.payload?.bucket;
    if (typeof bucket === "number") setFilters({ fit: bucket });
  };

  return (
    <Figure
      claim={
        excluded > 0
          ? `The fit ≥ ${threshold} cut excludes ${excluded} of ${fits.length} roles that match every other filter.`
          : `Nothing is excluded — every one of ${fits.length} roles that match your other filters clears fit ≥ ${threshold}.`
      }
      caption="Fit score distribution"
      note="Lighter bars are what a lower threshold would bring back. Nothing here is hidden, only excluded by the current cut."
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">
            Role count by fit-score bucket, against the fit ≥ {threshold} threshold
          </caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Fit range</th>
              <th className="px-2 py-1 font-medium">Roles</th>
              <th className="px-2 py-1 font-medium">Cleared by the current threshold</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            {buckets.map((b) => (
              <tr key={b.bucket}>
                <td className="px-2 py-1 tabular-nums">
                  {b.bucket}–{b.bucket + BUCKET_SIZE}
                </td>
                <td className="px-2 py-1 tabular-nums">{b.count}</td>
                <td className="px-2 py-1 text-muted-foreground">{b.above ? "yes" : "no"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ChartContainer config={config} className="aspect-auto h-28 w-full">
        <BarChart
          accessibilityLayer
          data={buckets}
          margin={{ left: 0, right: 4, top: 20, bottom: 0 }}
          barCategoryGap={1}
        >
          <XAxis
            dataKey="mid"
            type="number"
            domain={[0, 100]}
            ticks={[0, 20, 40, 60, 80, 100]}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
          />
          {/* Registered but visually silent, same as `PlatformBars` — `hide`
              would stop Recharts computing a domain and the bars would
              render as empty <g> elements. */}
          <YAxis type="number" domain={[0, "dataMax"]} hide />
          <ChartTooltip
            cursor={{ fill: "var(--accent)" }}
            content={
              <ChartTooltipContent
                // `label` itself is unusable here: `ChartTooltipContent`
                // only resolves it through a CONFIG lookup keyed by the
                // Bar's `dataKey` ("count"), which isn't in `config` at all
                // — the bucket's own numeric x-value is reachable only
                // through the raw payload's original datum instead.
                labelFormatter={(_value, payload) => {
                  const bucket = payload?.[0]?.payload?.bucket;
                  return typeof bucket === "number"
                    ? `fit ${bucket}–${bucket + BUCKET_SIZE}`
                    : null;
                }}
              />
            }
          />
          <Bar
            dataKey="count"
            radius={[2, 2, 0, 0]}
            isAnimationActive={false}
            className="cursor-pointer"
            // Measured, not assumed: Recharts renders NO shape at all for a
            // `count: 0` bucket — not a zero-height one, an absent one. In
            // the real harvest the minimum fit is 25, so buckets 0/5/10/15/
            // 20 are empty and, without this, have no element to receive a
            // click or a mousemove — five unresponsive slots at the START
            // of a chart whose x-axis visually implies the whole 0–100
            // range is live. `minPointSize` floors every bar's rendered
            // height, giving even an empty bucket a thin, real, clickable
            // sliver.
            minPointSize={2}
            // Click sets `fit` to the bucket clicked; dragging across bars
            // keeps applying the bucket under the pointer. Both go through
            // `applyBucket`, which is the one place that reads the bucket
            // off the bar and writes it — there is no second code path to
            // drift from this one.
            onMouseDown={(item) => {
              setDragging(true);
              applyBucket(item);
            }}
            onMouseMove={(item) => {
              if (dragging) applyBucket(item);
            }}
          >
            {buckets.map((b) => (
              <Cell
                key={b.bucket}
                fill={b.above ? "var(--color-above)" : "var(--color-below)"}
              />
            ))}
          </Bar>
          {/* The cut. The one mark on this screen drawn in full foreground
              (black in light mode, white in dark), so the eye lands on the
              threshold before it reads any bar. */}
          <ReferenceLine
            x={threshold}
            stroke="var(--foreground)"
            strokeWidth={1.5}
            ifOverflow="extendDomain"
            label={{
              value: `fit ≥ ${threshold}`,
              position: "top",
              fill: "var(--foreground)",
              fontSize: 12,
            }}
          />
        </BarChart>
      </ChartContainer>
    </Figure>
  );
}
