"use client";

import { useId } from "react";
import { ChartStyle, type ChartConfig } from "@/components/ui/chart";
import { Figure } from "@/components/viz/figure";
import { range } from "@/lib/labels";
import type { QueueRow } from "@/lib/skill-analysis";

/**
 * `figTrack` (`dashboard.html:2908–2933`) — cumulative hours as a single
 * segmented track, with a marker at the point half the total gap mass
 * closes. Lives in the MOVES view, not Queue — the phase spec originally
 * assigned it to Queue; see the bug report's Phase 15b entry for why that
 * was wrong.
 *
 * Hand-rolled `<svg>`, not a Recharts stacked bar: Recharts models a stacked
 * bar as N series across shared categories, which fits poorly here (one
 * category, segments identified by move id, a reference line with custom
 * label placement above the bar) and buys nothing — the prototype's own
 * chart has no tooltip or legend to gain from Recharts' interaction layer.
 *
 * Uses `ChartStyle` directly rather than the full `ChartContainer` — the one
 * thing this needs is its `--color-*` injection (the same light/dark swap
 * the removed `FitHistogram` used for its two-tone split, needed here because
 * `--chart-1`/`--chart-4` are IDENTICAL lightness values in `:root` and
 * `.dark`, measured in phase 12a). `ChartContainer` also wraps children in
 * Recharts' `ResponsiveContainer`, which in recharts 3.x no longer clones
 * width/height onto its child — it only exposes them through a React
 * context that actual Recharts primitives (`<BarChart>`, etc.) read
 * internally, and deliberately renders that child inside a `{width:0,
 * height:0, overflow:'visible'}` div (recharts' own documented "shrink"
 * trick). A hand-rolled `<svg>` never reads that context, so a percentage
 * `width="100%"` on it resolves against that 0×0 ancestor and computes to
 * literal zero — invisible, with every element still present in the DOM.
 * Found by screenshot, not any assertion. Sizing this `<svg>` with plain
 * Tailwind classes (`h-28 w-full`) outside that machinery avoids the
 * conflict entirely, at the cost of manually replicating the one attribute
 * `ChartContainer` would have set: `data-chart={chartId}`, which is what
 * `ChartStyle`'s injected CSS actually selects on.
 */
const config = {
  early: {
    label: "first two moves",
    theme: { light: "var(--chart-4)", dark: "var(--chart-1)" },
  },
} satisfies ChartConfig;

const W = 720;
const H = 112;
const BAR_Y = 40;
const BAR_H = 26;

export function MoveTrack({ queue }: { queue: QueueRow[] }) {
  const chartId = `chart-move-track-${useId().replace(/:/g, "")}`;
  const total = queue[queue.length - 1].cum_hi;
  // The prototype hardcodes this marker at the literal `18` — which, measured,
  // is exactly `queue[1].cum_hi` (the second move's own cumulative-hours
  // figure) in the current data. Derived here rather than repeated as a
  // second hardcoded copy of the same number that could silently disagree
  // with the queue if the hours ever change.
  const halfPoint = queue[1].cum_hi;

  // Each segment's start is `cum_hi - hi` — the running total BEFORE this
  // move — which the harvest already carries per row, so this needs no
  // accumulator: a mutable running total across `.map()` is exactly the
  // kind of closure mutation the React Compiler's purity check (correctly)
  // rejects in a component body.
  const segments = queue.map((m, i) => ({
    id: m.id,
    x: ((m.cum_hi - m.hi) / total) * W,
    width: (m.hi / total) * W,
    isEarly: i < 2,
  }));
  const markerX = (halfPoint / total) * W;

  return (
    <Figure
      claim="Bar width is hours. The two filled blocks are the first two moves."
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">Hours per move, in plan order</caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Move</th>
              <th className="px-2 py-1 font-medium">Hours</th>
              <th className="px-2 py-1 font-medium">Cumulative</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            {queue.map((m) => (
              <tr key={m.id}>
                <td className="px-2 py-1">{m.id}</td>
                <td className="px-2 py-1 tabular-nums">
                  {range(m.lo, m.hi)}
                </td>
                <td className="px-2 py-1 tabular-nums">
                  {range(m.cum_lo, m.cum_hi)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div data-chart={chartId} className="aspect-auto h-28 w-full">
        <ChartStyle id={chartId} config={config} />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-full w-full"
          role="img"
          aria-label={`The six moves as a track. The first two take ${queue[0].hi} to ${queue[1].hi} hours and close half the problem.`}
        >
          {segments.map((s) => (
            <g key={s.id}>
              <rect
                x={s.x}
                y={BAR_Y}
                width={Math.max(2, s.width - 2)}
                height={BAR_H}
                rx={2}
                fill={s.isEarly ? "var(--color-early)" : "none"}
                stroke={s.isEarly ? "none" : "var(--border)"}
                strokeWidth={1.2}
              />
              <text
                x={s.x + 3}
                y={BAR_Y + BAR_H + 15}
                fontSize={10.5}
                fill={s.isEarly ? "var(--color-early)" : "var(--muted-foreground)"}
                fontWeight={s.isEarly ? 600 : 400}
              >
                {s.id}
              </text>
            </g>
          ))}
          <line
            x1={markerX}
            y1={BAR_Y - 12}
            x2={markerX}
            y2={BAR_Y + BAR_H + 4}
            stroke="var(--foreground)"
            strokeWidth={1.4}
            strokeDasharray="3 3"
          />
          <text
            x={markerX + 6}
            y={BAR_Y - 16}
            fontSize={11.5}
            fontWeight={600}
            fill="var(--foreground)"
          >
            half the problem closes here — {halfPoint} hours
          </text>
          <text
            x={W}
            y={BAR_Y + BAR_H + 15}
            textAnchor="end"
            fontSize={10.5}
            fill="var(--muted-foreground)"
          >
            {total} hours total
          </text>
        </svg>
      </div>
    </Figure>
  );
}
