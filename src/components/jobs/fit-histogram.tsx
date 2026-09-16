"use client";

import { Bar, BarChart, Cell, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Figure } from "@/components/viz/figure";
import { BUCKET_SIZE, countExcluded, fitBuckets } from "@/lib/fit-buckets";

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
 */
const config = {
  above: {
    label: "at or above threshold",
    theme: { light: "var(--chart-4)", dark: "var(--chart-1)" },
  },
  below: {
    label: "below threshold",
    theme: { light: "var(--chart-1)", dark: "var(--chart-4)" },
  },
} satisfies ChartConfig;

export function FitHistogram({
  fits,
  threshold,
}: {
  /** Every row's `fit`, with every filter but the fit threshold applied. */
  fits: readonly number[];
  threshold: number;
}) {
  const buckets = fitBuckets(fits, threshold);
  const excluded = countExcluded(fits, threshold);

  return (
    <Figure
      claim={
        excluded > 0
          ? `The fit ≥ ${threshold} cut excludes ${excluded} of ${fits.length} roles that match every other filter.`
          : `Nothing is excluded — every one of ${fits.length} roles that match your other filters clears fit ≥ ${threshold}.`
      }
      caption="Fit score distribution"
      note="Muted bars are what a lower threshold would bring back; nothing here is hidden, only excluded by the current cut."
    >
      <ChartContainer config={config} className="aspect-auto h-32 w-full">
        <BarChart
          accessibilityLayer
          data={buckets}
          margin={{ left: 0, right: 4, top: 4, bottom: 0 }}
          barCategoryGap={1}
        >
          <XAxis
            dataKey="bucket"
            type="number"
            domain={[0, 100]}
            ticks={[0, 20, 40, 60, 80, 100]}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11.5, fill: "var(--muted-foreground)" }}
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
          <Bar dataKey="count" radius={[2, 2, 0, 0]} isAnimationActive={false}>
            {buckets.map((b) => (
              <Cell
                key={b.bucket}
                fill={b.above ? "var(--color-above)" : "var(--color-below)"}
              />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
    </Figure>
  );
}
