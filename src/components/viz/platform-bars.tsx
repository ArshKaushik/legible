"use client";

import { Bar, BarChart, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { platformLabel } from "@/lib/labels";

/**
 * Where the board's rows came from, by ATS platform.
 *
 * Magnitude across one categorical dimension, nine values, long labels ->
 * horizontal bars. Single series, so no legend: the caption names it.
 * One hue, because this is magnitude, not identity — cycling nine
 * categorical colours here would imply the platforms are a palette.
 */
const config = {
  n: { label: "roles", color: "var(--chart-3)" },
} satisfies ChartConfig;

/**
 * The `Figure` disclosure's table view, exported so both call sites
 * (`/method` and `/system` render this same chart with different
 * claim/note text around it) pass the SAME markup rather than each hand-
 * rolling its own — the exact duplication that let `/method`'s copy miss
 * the 13b accessibility fix the first time: `/system`'s `<Figure>` got a
 * `tableView` prop, `/method`'s separate `<Figure>` call for the identical
 * chart did not, since nothing tied the two together.
 */
export function PlatformBarsTable({
  data,
}: {
  data: { platform: string; n: number }[];
}) {
  return (
    <table className="w-full text-xs">
      <caption className="sr-only">Roles by ATS platform</caption>
      <thead className="bg-muted/50">
        <tr className="text-left">
          <th className="px-2 py-1 font-medium">Platform</th>
          <th className="px-2 py-1 font-medium">Roles</th>
        </tr>
      </thead>
      <tbody className="[&_tr]:border-t">
        {data.map((p) => (
          <tr key={p.platform}>
            <td className="px-2 py-1">{platformLabel(p.platform)}</td>
            <td className="px-2 py-1 tabular-nums">{p.n}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PlatformBars({
  data,
}: {
  data: { platform: string; n: number }[];
}) {
  // Stored codes (`ashby`, `corpus`) become labels here, so both callers
  // show "Ashby" and "Saved job ad" without each mapping them (2026-11-26).
  const rows = data.map((p) => ({ ...p, label: platformLabel(p.platform) }));
  return (
    <ChartContainer
      config={config}
      className="aspect-auto h-[260px] w-full max-w-prose"
    >
      <BarChart
        accessibilityLayer
        data={rows}
        layout="vertical"
        margin={{ left: 4, right: 28, top: 4, bottom: 4 }}
        barCategoryGap={4}
        maxBarSize={14}
      >
        {/* Registered but visually silent. Do NOT use `hide`: it stops
            Recharts computing a domain, and the bars render as empty <g>. */}
        <XAxis
          type="number"
          domain={[0, "dataMax"]}
          tickLine={false}
          axisLine={false}
          tick={false}
          height={0}
        />
        <YAxis
          type="category"
          dataKey="label"
          tickLine={false}
          axisLine={false}
          width={110}
          tick={{ fontSize: 11.5, fill: "var(--muted-foreground)" }}
        />
        <ChartTooltip
          cursor={{ fill: "var(--accent)" }}
          content={<ChartTooltipContent />}
        />
        {/* 4px rounded data-end, anchored to the baseline. */}
        {/* Animation off, deliberately. An entry animation adds nothing to a
            dense analytical chart, prefers-reduced-motion would disable it
            anyway, and it makes the rendered SVG deterministic so charts can
            be regression-tested by diffing two renders. It also happens to be
            why these bars appeared blank in headless capture: Recharts grows
            bars from width 0, and a width-0 Rectangle returns null. */}
        <Bar
          dataKey="n"
          fill="var(--color-n)"
          radius={[0, 4, 4, 0]}
          isAnimationActive={false}
          label={{
            position: "right",
            fontSize: 11.5,
            fill: "var(--muted-foreground)",
          }}
        />
      </BarChart>
    </ChartContainer>
  );
}
