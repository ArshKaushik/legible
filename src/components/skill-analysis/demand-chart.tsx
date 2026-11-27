import { Figure } from "@/components/viz/figure";
import type { FreqRow } from "@/lib/skill-analysis";
import { demandRows } from "@/lib/skill-analysis-corpus";

const ROW_H = 27;
const TRACK_X = 200;
const TRACK_W = 340;

/**
 * `figDemand` (`dashboard.html:3031–3062`) — the curated 7-capability
 * subset that justifies the Cuts view's kill list: how often each is
 * actually asked for, across the corpus.
 *
 * The `pick` list itself stays a literal (verified against current
 * `DATA.freq` in `skill-analysis-corpus.ts` — which editorial 7 argue for
 * the cut list is not a derivable aggregate), but the count of job
 * descriptions is: the source hardcodes "zero of **49**" and an aria-label
 * naming "**49** job ads" as two SEPARATE literals alongside
 * `DATA.meta.jd_distinct`, which is also 49 today and is what both actually
 * mean. Both now read `meta.jdDistinct`.
 *
 * The "dead-stop" treatment (`dead = r.v === 0`) is exact: a capability at
 * literally 0% renders no bar at all — a bar of width 0 would be invisible
 * anyway — and gets a short stop-line plus "zero of N" instead, so a true
 * zero reads as a stated fact rather than a blank space that could just as
 * easily be a rendering bug. In foreground ink at 500, not the destructive
 * hue it had until the 2026-11-26 unslop pass: a zero is the finding, not a
 * failure, and DESIGN.md › Colour keeps that token for status (bug #254).
 */
export function DemandChart({ freq, jdDistinct }: { freq: FreqRow[]; jdDistinct: number }) {
  const rows = demandRows(freq);
  const h = rows.length * ROW_H + 4;
  const w = 620;

  return (
    <Figure
      note={`Share of the ${jdDistinct} job ads that list each one as required. The bottom two are why they are on the cut list.`}
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">Hard demand for each cut-list candidate</caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Capability</th>
              <th className="px-2 py-1 text-right font-medium">Hard demand</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            {rows.map((r) => (
              <tr key={r.capability}>
                <td className="px-2 py-1">{r.capability}</td>
                <td className="px-2 py-1 text-right tabular-nums">
                  {r.hardPct === 0 ? `zero of ${jdDistinct}` : `${r.hardPct}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full max-w-2xl"
        role="img"
        aria-label={`How often each skill is listed as required across the ${jdDistinct} job ads.`}
      >
        {rows.map((r, i) => {
          const y = i * ROW_H;
          const dead = r.hardPct === 0;
          return (
            <g key={r.capability}>
              <text
                x={TRACK_X - 10}
                y={y + 14}
                textAnchor="end"
                fontSize={11.5}
                fontWeight={dead ? 500 : 400}
                fill="var(--foreground)"
              >
                {r.capability}
              </text>
              {dead ? (
                <>
                  <line
                    x1={TRACK_X}
                    y1={y + 9}
                    x2={TRACK_X + 34}
                    y2={y + 9}
                    stroke="var(--foreground)"
                    strokeWidth={1.6}
                  />
                  <text
                    x={TRACK_X + 42}
                    y={y + 14}
                    fontSize={11.5}
                    fontWeight={500}
                    fill="var(--foreground)"
                  >
                    zero of {jdDistinct}
                  </text>
                </>
              ) : (
                <>
                  <rect
                    x={TRACK_X}
                    y={y}
                    width={(r.hardPct / 100) * TRACK_W}
                    height={17}
                    rx={2}
                    fill="var(--primary)"
                    opacity={0.85}
                  />
                  <text
                    x={TRACK_X + (r.hardPct / 100) * TRACK_W + 8}
                    y={y + 13}
                    fontSize={11}
                    fill="var(--muted-foreground)"
                  >
                    {r.hardPct}%
                  </text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </Figure>
  );
}
