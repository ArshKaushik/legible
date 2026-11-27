"use client";

import { Figure } from "@/components/viz/figure";
import { useDrawWidth } from "@/components/viz/use-draw-width";
import type { ScatterPoint } from "@/lib/skill-analysis";

const ROW_H = 22;
const PAD_L = 186;
const PAD_R = 40;
/** The narrowest the chart draws at (2026-11-26 unslop pass). It used to draw
 *  at a fixed 640 units, and in the Scorecard's figure column (~450px at
 *  1440) that shrank every label to about 8px. Now it draws at its box's
 *  width (`useDrawWidth`), so labels stay at 11.5px; 440 is the least that
 *  fits the label column, four score steps and the legend. Narrower boxes
 *  (phones) scale it down from here. */
const MIN_W = 440;
const MIN_HARD_PCT = 10;
const TOP_N = 16;
const TICKS = [0, 1, 2, 3, 4];

/**
 * `figDumbbell` (`dashboard.html:2936–2966`) — for each of the most-demanded
 * capabilities, what you can do against what anyone can verify, as two dots
 * joined by a line. "35 rows of numbers become one picture", per the source.
 *
 * A hand-built diagram, not `ChartContainer`: Recharts has no dumbbell mark,
 * and the phase spec's own fallback ("hand-rolled SVG if Recharts fights the
 * pairing") is the right call — a paired-Scatter-plus-line-layer construction
 * would be three coordinated series to draw two dots and a rule. Bug #158
 * also rules out putting a raw `<svg>` inside `ResponsiveContainer`.
 *
 * The subset is the source's: `hard_pct >= 10` (27 rows qualify), sorted by
 * `hard_pct` descending, first 16. **The sort is by `hard_pct` alone**, so
 * ties keep their harvest order — `Array.prototype.sort` is stable, and
 * reproducing that is what keeps the picture byte-identical between renders.
 * Measured: the 16/17 cut currently falls between 24% and 22%, so tie order
 * cannot change which rows appear, only the order they appear in.
 */
export function DumbbellChart({ scatter }: { scatter: ScatterPoint[] }) {
  const [boxRef, W] = useDrawWidth(MIN_W);
  const rows = scatter
    .filter((r) => r.hard_pct >= MIN_HARD_PCT)
    .slice()
    // Stable: equal `hard_pct` keeps harvest order, exactly as the source's
    // single-key comparator does.
    .sort((a, b) => b.hard_pct - a.hard_pct)
    .slice(0, TOP_N);

  const h = rows.length * ROW_H + 46;
  const sx = (v: number) => PAD_L + (v / 4) * (W - PAD_L - PAD_R);
  const underselling = rows.filter((r) => r.leg < r.cap).length;

  return (
    <Figure
      claim={
        `The ${rows.length} skills employers ask for most. The gap between the two dots is the ` +
        `work. Where the hollow dot sits left of the filled one, you are underselling yourself.`
      }
      note={
        `${underselling} of these ${rows.length} score lower on what a stranger can verify than ` +
        `on what you can actually do.`
      }
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">
            The {rows.length} most-demanded capabilities, scored twice
          </caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Capability</th>
              <th className="px-2 py-1 text-right font-medium">Hard demand</th>
              <th className="px-2 py-1 text-right font-medium">Can do</th>
              <th className="px-2 py-1 text-right font-medium">Can be seen</th>
              <th className="px-2 py-1 text-right font-medium">Gap</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            {rows.map((r) => (
              <tr key={r.capability}>
                <td className="px-2 py-1">{r.capability}</td>
                <td className="px-2 py-1 text-right tabular-nums">{r.hard_pct}%</td>
                <td className="px-2 py-1 text-right tabular-nums">{r.cap}</td>
                <td className="px-2 py-1 text-right tabular-nums">{r.leg}</td>
                <td className="px-2 py-1 text-right tabular-nums">
                  {r.cap === r.leg ? "—" : r.cap - r.leg}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div ref={boxRef}>
        <svg
          viewBox={`0 0 ${W} ${h}`}
          className="h-auto w-full"
          role="img"
          aria-label={
            `For each of the ${rows.length} most-demanded capabilities, how well you do it against ` +
            `how easily it can be checked.`
          }
        >
          {TICKS.map((t) => (
            <g key={t}>
              <line
                x1={sx(t)}
                y1={26}
                x2={sx(t)}
                y2={h - 20}
                stroke="var(--border)"
                strokeWidth={1}
                opacity={t === 0 ? 1 : 0.55}
              />
              <text
                x={sx(t)}
                y={18}
                textAnchor="middle"
                fontSize={10}
                fill="var(--muted-foreground)"
              >
                {t}
              </text>
            </g>
          ))}

          {rows.map((r, i) => {
            const y = 34 + i * ROW_H;
            const a = sx(Math.min(r.cap, r.leg));
            const b = sx(Math.max(r.cap, r.leg));
            return (
              <g key={r.capability}>
                {/* The source truncates any name over 26 characters to 25 plus
                    an ellipsis (`:2954`). The longest of these 16 is 28
                    characters, so widening the label column by 14 units shows
                    every name in full instead — the spec's own "don't silently
                    drop long names", taken the direct way. */}
                <text
                  x={PAD_L - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize={11.5}
                  fill="var(--foreground)"
                >
                  {r.capability}
                </text>
                <line x1={a} y1={y} x2={b} y2={y} stroke="var(--border)" strokeWidth={3} />
                {/* Filled (what you can do) FIRST, hollow (what anyone can
                    see) on top and one unit WIDER — the source draws the hollow
                    dot first and then covers it with a filled dot of the same
                    4.6 radius. 8 of these 16 rows score equal on both axes, so
                    in the source half the chart silently loses its hollow
                    marker and "both at 3" becomes indistinguishable from "only
                    capability known". At equal radii the ring is a 0.8-unit
                    sliver; at 5.6 a coincident pair reads clearly as a ring
                    around a dot, and a real gap still reads as two marks. */}
                <circle cx={sx(r.cap)} cy={y} r={4.6} fill="var(--primary)" />
                <circle
                  cx={sx(r.leg)}
                  cy={y}
                  r={5.6}
                  fill="none"
                  stroke="var(--muted-foreground)"
                  strokeWidth={1.6}
                />
              </g>
            );
          })}

          <text x={PAD_L} y={h - 5} fontSize={10.5} fontWeight={500} fill="var(--primary)">
            ● what you can do
          </text>
          <text x={PAD_L + 128} y={h - 5} fontSize={10.5} fill="var(--muted-foreground)">
            ○ what anyone can see
          </text>
        </svg>
      </div>
    </Figure>
  );
}
