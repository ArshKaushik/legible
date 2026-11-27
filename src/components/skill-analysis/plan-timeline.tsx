"use client";

import { Figure } from "@/components/viz/figure";
import { useDrawWidth } from "@/components/viz/use-draw-width";
import type { MonthRow } from "@/lib/skill-analysis";
import { monthAbbrev, monthLongLabel, monthPosition, reweightMarker } from "@/lib/skill-analysis-figures";

/** The narrowest drawing; wider boxes draw wider (`useDrawWidth`). */
const MIN_W = 720;
const BAR_Y = 34;
const H = 96;
const BAR_H = 24;
/** About 6px per character at 11px, so a month block shows as much of its
 *  first item as fits: 20 characters at 720, about 32 at 1440. */
const PX_PER_CHAR = 6;

/**
 * `figTimeline` (`dashboard.html:2969–2990`) — the plan's months as a strip,
 * with the one decision point marked.
 *
 * Three frozen literals in the source, all replaced with the derivation they
 * were standing in for:
 *
 *   - the decision line's x position, hardcoded at `segW * 3.5`. Derived it
 *     is `3 + 14/31 = 3.45` columns — half a day's width off, which is why
 *     nothing ever looked wrong.
 *   - its label, hardcoded as `'15 Dec — decide whether to change tack'`. The
 *     date now comes from the same month item the position does ("15 Dec
 *     reweight decision", `months[3].items`); only the instruction is copy.
 *   - the aria-label, hardcoded as "September 2026 to February 2027".
 *
 * The month abbreviation also stops being two hardcoded year replacements
 * (`.replace(' 2026','').replace(' 2027','')`) — see `monthAbbrev`.
 */
export function PlanTimeline({ months }: { months: MonthRow[] }) {
  const [boxRef, W] = useDrawWidth(MIN_W);
  const segW = W / months.length;
  const itemChars = Math.floor(segW / PX_PER_CHAR);
  const rw = reweightMarker(months);
  const rwPos = rw ? monthPosition(rw.t, months) : null;
  const markerX = rwPos ? (rwPos.index + rwPos.frac) * segW : null;

  return (
    <Figure
      claim="Each block is a month. The line is the one decision point."
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">Every month in the plan, with its items</caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Month</th>
              <th className="px-2 py-1 font-medium">What happens</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            {months.map((m) => (
              <tr key={m.key}>
                <td className="px-2 py-1 whitespace-nowrap">{m.m}</td>
                <td className="px-2 py-1">{m.items.join("; ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <div ref={boxRef}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full"
          role="img"
          aria-label={`${monthLongLabel(months[0].m)} to ${monthLongLabel(months[months.length - 1].m)}, month by month.`}
        >
          {months.map((m, i) => {
            const x = i * segW;
            const last = i === months.length - 1;
            const first = m.items[0] ?? "";
            // The source slices to 15 characters with no ellipsis, so a label
            // reads "M1 labelling pa". Kept the width budget, added the "…" so
            // a truncation is visible as one.
            const label = first.length > itemChars ? `${first.slice(0, itemChars).trimEnd()}…` : first;
            return (
              <g key={m.key}>
                <rect
                  x={x}
                  y={BAR_Y}
                  width={segW - 3}
                  height={BAR_H}
                  rx={2}
                  // The last month is a holding month, so it is drawn as an
                  // outline rather than a filled block.
                  fill={last ? "none" : "var(--primary)"}
                  fillOpacity={last ? 0 : 0.1}
                  stroke={last ? "var(--border)" : "none"}
                  strokeWidth={1.2}
                />
                <text
                  x={x + 4}
                  y={BAR_Y - 8}
                  fontSize={11}
                  fontWeight={500}
                  fill="var(--foreground)"
                >
                  {monthAbbrev(m.m)}
                </text>
                <text x={x + 6} y={BAR_Y + 16} fontSize={11} fill="var(--muted-foreground)">
                  {label}
                </text>
              </g>
            );
          })}

          {markerX != null && rw ? (
            <>
              <line
                x1={markerX}
                y1={BAR_Y - 22}
                x2={markerX}
                y2={BAR_Y + 34}
                stroke="var(--foreground)"
                strokeWidth={1.6}
              />
              <text
                x={markerX + 5}
                y={BAR_Y + 46}
                fontSize={11}
                fontWeight={500}
                fill="var(--foreground)"
              >
                {rw.day} {rw.abbrev} — decide whether to change tack
              </text>
            </>
          ) : null}
        </svg>
      </div>
    </Figure>
  );
}
