"use client";

import { Figure } from "@/components/viz/figure";
import { useDrawWidth } from "@/components/viz/use-draw-width";
import type { FreqRow } from "@/lib/skill-analysis";
import { groupedFreq } from "@/lib/skill-analysis-corpus";

const ROW_H = 22;
const TRACK_X = 200;
const NUM_COL_W = 36;
/** The narrowest the chart draws at: a 200-unit bar track. Wider boxes (up
 *  to the `max-w-2xl` cap) draw at their measured width (`useDrawWidth`) and
 *  give the extra to the track (2026-11-26 unslop pass). Drawn at a fixed
 *  482 and stretched to 672px, the skill names rendered at 16px, larger than
 *  the 14px group headings above them. */
const MIN_W = TRACK_X + 200 + 10 + 2 * NUM_COL_W;

/**
 * The frequency bars from `viewMarket` (`dashboard.html:3960–3995`) — the
 * densest chart in Skill Analysis by row count: 34 capabilities across 9
 * groups, each with two overlaid bars ("hard" requirement vs "any"
 * mention).
 *
 * **The top-level plan's own reason this stayed a hardcoded chart until
 * now:** the master plan's original ten-graphics inventory counted this as
 * a "div-based percentage bar" (`<i style="width:N%">`), not a chart with a
 * scale — 15e's own overview correction is what found it. It has an axis
 * (0–100%) and a legend, so it gets the same `Figure` claim/note/tableView
 * treatment as every other graphic here.
 *
 * **Hand-rolled `<svg>`, not `ChartContainer`'s `<Bar>`.** Two bars sharing
 * one row and starting from the SAME x=0 origin — "hard" drawn solid inside
 * "any" drawn as an outline track — is a bullet-chart overlay. Recharts'
 * `<Bar>` grouping places multiple series in a category SIDE BY SIDE
 * (unless `stackId` is shared, which concatenates them end-to-end instead
 * of overlaying from zero); neither matches what two `<div style="width:
 * N%">` bars stacked in the same track achieve for free. Same reasoning
 * `MoveTrack` (15b) and `ChannelTimeline` (15c) already used for their own
 * no-native-chart-type cases, and the same reason bug #158 rules out
 * putting this inside `ResponsiveContainer` regardless.
 */
export function FreqChart({ freq }: { freq: FreqRow[] }) {
  const [boxRef, w] = useDrawWidth(MIN_W);
  const trackW = w - TRACK_X - 10 - 2 * NUM_COL_W;
  const grouped = groupedFreq(freq);

  return (
    <Figure
      note="Solid bar means the job ads list it as required. Outline means they only mention it."
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">
            Every capability&apos;s hard and any-mention demand, by group
          </caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Group</th>
              <th className="px-2 py-1 font-medium">Capability</th>
              <th className="px-2 py-1 text-right font-medium">Hard demand</th>
              <th className="px-2 py-1 text-right font-medium">Any mention</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            {grouped.flatMap(({ group, rows }) =>
              rows.map((r) => (
                <tr key={r.capability}>
                  <td className="text-muted-foreground px-2 py-1">{group}</td>
                  <td className="px-2 py-1">{r.capability}</td>
                  <td className="px-2 py-1 text-right tabular-nums">{r.hard_pct}%</td>
                  <td className="px-2 py-1 text-right tabular-nums">{r.raw_pct}%</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      }
    >
      <div ref={boxRef} className="flex max-w-2xl flex-col gap-5">
        {grouped.map(({ group, rows }, gi) => {
          const numColW = NUM_COL_W;
          const trackX = TRACK_X;
          const hardX = trackX + trackW + 10;
          const rawX = hardX + numColW;
          const headerOffset = gi === 0 ? ROW_H : 0;
          const h = rows.length * ROW_H + headerOffset + 4;
          return (
            <div key={group}>
              {/* `h3`: the Market page wraps this chart in its own `h2`
                  ("Demand by capability"), so each group name is one level
                  below that — an axe `heading-order` fix from 15f's sweep. */}
              <h3 className="mb-1.5 text-sm font-medium">{group}</h3>
              <svg
                viewBox={`0 0 ${w} ${h}`}
                className="h-auto w-full"
                role="img"
                aria-label={`${group}: ${rows.map((r) => `${r.capability} ${r.hard_pct}% hard, ${r.raw_pct}% any mention`).join("; ")}.`}
              >
                {/* Column headers, only above the FIRST group — matching the
                    source's own `if (gi === 0)` (`dashboard.html:3975`). */}
                {gi === 0 ? (
                  <g fontSize={10} fill="var(--muted-foreground)">
                    <text x={hardX + numColW - 4} y={12} textAnchor="end">
                      hard
                    </text>
                    <text x={rawX + numColW - 4} y={12} textAnchor="end">
                      any
                    </text>
                  </g>
                ) : null}
                {rows.map((r, i) => {
                  const y = headerOffset + i * ROW_H;
                  return (
                    <g key={r.capability}>
                      <text
                        x={trackX - 8}
                        y={y + 14}
                        textAnchor="end"
                        fontSize={11.5}
                        fill="var(--foreground)"
                      >
                        {r.capability}
                      </text>
                      {/* "any" (raw_pct) as the outline track, "hard" as the
                          solid fill drawn on top — both start at x=0, the
                          overlay the div-based original achieved with two
                          absolutely-positioned <i> elements. */}
                      <rect
                        x={trackX}
                        y={y + 3}
                        width={(r.raw_pct / 100) * trackW}
                        height={13}
                        rx={2}
                        fill="none"
                        stroke="var(--muted-foreground)"
                        strokeWidth={1}
                        opacity={r.raw_pct === 0 ? 0 : 0.6}
                      />
                      <rect
                        x={trackX}
                        y={y + 3}
                        width={(r.hard_pct / 100) * trackW}
                        height={13}
                        rx={2}
                        fill="var(--primary)"
                        opacity={0.85}
                      />
                      <text
                        x={hardX + numColW - 4}
                        y={y + 13}
                        textAnchor="end"
                        fontSize={10.5}
                        fill="var(--foreground)"
                      >
                        {r.hard_pct}%
                      </text>
                      <text
                        x={rawX + numColW - 4}
                        y={y + 13}
                        textAnchor="end"
                        fontSize={10.5}
                        fill="var(--muted-foreground)"
                      >
                        {r.raw_pct}%
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          );
        })}
      </div>
    </Figure>
  );
}
