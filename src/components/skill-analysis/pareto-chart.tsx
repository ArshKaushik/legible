"use client";

import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { Figure } from "@/components/viz/figure";
import type { ParetoRow } from "@/lib/skill-analysis";
import { pct } from "@/lib/skill-analysis-figures";
import { ParetoTable } from "./pareto-table";

/**
 * `drawPareto` (`dashboard.html:3515–3643`) — gap mass by rank, with the
 * cumulative curve and the 80% boundary.
 *
 * **One axis, not two.** The source plots `mass` (0–1.3) as bars against a
 * left axis and `cum` (0–100%) as the line against a right one. The
 * top-level plan forbids dual-axis charts outright — two y-scales make the
 * crossover an artifact of how you scaled them — and audit check 24 enforces
 * it by grepping for `yAxisId`. So the bars plot `share` instead: the same
 * quantity as a percentage of total gap mass, which puts both series on one
 * 0–100 axis and costs no information.
 *
 * That substitution is only lossless if `share` really is `mass / total`,
 * so it is checked rather than assumed — `assertSkillAnalysisIntegrity` now
 * carries the source's own 0.12-point tolerance on it. Worth knowing: the
 * shares are each rounded to one decimal and therefore sum to 100.3, not
 * 100, so the plan's word "exactly" is a slight overstatement (the
 * cumulative column does end at exactly 100).
 *
 * **`pareto_boundary_index` stays embedded, never recomputed** — float
 * accumulation gives 79.999% where the data says 80.0 (the source repeats
 * this at `:3533`).
 *
 * One deliberate deviation: the source places each cumulative point on its
 * bar's RIGHT edge rather than the centre (`:3618`), so the 80% crossing
 * lands exactly on a bar boundary. Recharts aligns a line to the category
 * band centre, and forcing right-edge alignment would mean a numeric axis
 * with hand-computed pixel bar widths — fighting the library for sub-bar
 * precision. Instead all three exact statements are kept: the horizontal 80%
 * rule, a vertical rule on the boundary bar, and the label naming the gap
 * number.
 */
/** The same measured pairing `capability-scatter.tsx` documents in full: the
 *  two views sit on the same page and must not disagree about which axis is
 *  which. `--chart-5`→`--chart-1` for legibility (prominent in both modes),
 *  a non-swapping mid-grey `--chart-2` for capability. */
const config = {
  legibility: {
    label: "legibility",
    theme: { light: "var(--chart-5)", dark: "var(--chart-1)" },
  },
  capability: {
    label: "capability",
    theme: { light: "var(--chart-2)", dark: "var(--chart-2)" },
  },
  cum: { label: "cumulative share", color: "var(--foreground)" },
} satisfies ChartConfig;

type Row = ParetoRow & { rank: number };

function ParetoTip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: Row }[];
}) {
  // `payload[0].payload`, not a config-keyed label lookup — see bug #128.
  if (!active || !payload?.length) return null;
  const g = payload[0].payload;
  return (
    <div className="bg-background border-border grid gap-1 rounded-md border px-2.5 py-1.5 text-xs shadow-md">
      <p className="text-foreground font-medium">
        {g.rank}. {g.capability}
      </p>
      <p className="text-muted-foreground tabular-nums">
        mass {g.mass.toFixed(2)} · share {pct(g.share)}
      </p>
      <p className="text-muted-foreground tabular-nums">cumulative {pct(g.cum)}</p>
      <p className="text-muted-foreground">bound by {g.axis}</p>
    </div>
  );
}

export function ParetoChart({
  pareto,
  boundaryIndex,
}: {
  pareto: ParetoRow[];
  boundaryIndex: number;
}) {
  const rows: Row[] = pareto.map((g, i) => ({ ...g, rank: i + 1 }));
  const boundary = rows[boundaryIndex];

  return (
    <Figure
      claim={
        `80% of gap mass takes ${boundaryIndex + 1} of ${pareto.length} gaps. There is no knee.`
      }
      note={
        `The largest single gap carries ${pct(pareto[0].share)}. A classic Pareto would put 80% ` +
        `inside the top fifth; here it takes ${boundaryIndex + 1} of ${pareto.length} gaps, which ` +
        `is ${Math.round((100 * (boundaryIndex + 1)) / pareto.length)}% of them. A flat curve is ` +
        `itself the finding: the market is asking for breadth, not a few missing pieces. The ` +
        `useful cut is the binding axis, not the vital few.`
      }
      tableView={<ParetoTable pareto={pareto} boundaryIndex={boundaryIndex} />}
    >
      <div className="text-muted-foreground mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="flex items-center gap-1.5">
          <i
            className="size-2.5 rounded-sm"
            style={{ background: "var(--color-legibility)" }}
            aria-hidden
          />
          legibility
        </span>
        <span className="flex items-center gap-1.5">
          <i
            className="size-2.5 rounded-sm"
            style={{ background: "var(--color-capability)" }}
            aria-hidden
          />
          capability
        </span>
        <span className="flex items-center gap-1.5">
          <i className="bg-foreground h-0.5 w-4" aria-hidden />
          cumulative share
        </span>
      </div>

      <ChartContainer config={config} className="aspect-auto h-72 w-full">
        <ComposedChart data={rows} margin={{ top: 12, right: 8, bottom: 18, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.8} />
          <XAxis
            dataKey="rank"
            type="category"
            tickLine={false}
            axisLine={{ stroke: "var(--foreground)" }}
            tick={{ fontSize: 10.5, fill: "var(--muted-foreground)" }}
            interval={0}
            label={{
              value: "Gaps in rank order. Names are in the table below.",
              position: "insideBottom",
              offset: -14,
              style: { fontSize: 11.5, fill: "var(--muted-foreground)" },
            }}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 20, 40, 60, 80, 100]}
            tickFormatter={(v: number) => `${v}%`}
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            width={38}
          />

          {/* The 80% guide and the boundary, both from the embedded index. */}
          <ReferenceLine
            y={80}
            stroke="var(--muted-foreground)"
            strokeDasharray="3 3"
            label={{
              value: `80% is reached here, at gap ${boundaryIndex + 1}`,
              position: "insideTopLeft",
              style: { fontSize: 11.5, fontWeight: 600, fill: "var(--foreground)" },
            }}
          />
          <ReferenceLine
            x={boundary.rank}
            stroke="var(--muted-foreground)"
            strokeDasharray="3 3"
          />

          <ChartTooltip cursor={{ fill: "var(--accent)" }} content={<ParetoTip />} />

          <Bar dataKey="share" isAnimationActive={false} radius={[2, 2, 0, 0]}>
            {rows.map((g, i) => (
              <Cell
                key={g.capability}
                fill={
                  g.axis === "legibility"
                    ? "var(--color-legibility)"
                    : "var(--color-capability)"
                }
                // Past the 80% boundary the bars recede. The source sets .5
                // here and .42 on mouse-out, which is a bug in the source
                // (a hovered-then-left bar never returns to its original
                // shade); one value, used consistently.
                opacity={i <= boundaryIndex ? 1 : 0.5}
              />
            ))}
          </Bar>
          <Line
            dataKey="cum"
            type="linear"
            isAnimationActive={false}
            stroke="var(--foreground)"
            strokeWidth={2}
            dot={{ r: 2.8, fill: "var(--background)", stroke: "var(--foreground)", strokeWidth: 1.6 }}
            activeDot={{ r: 4 }}
          />
          {/* The one emphasised point on the curve: where 80% is reached. */}
          <ReferenceDot
            x={boundary.rank}
            y={boundary.cum}
            r={4.5}
            fill="var(--foreground)"
            stroke="var(--foreground)"
          />
        </ComposedChart>
      </ChartContainer>
    </Figure>
  );
}
