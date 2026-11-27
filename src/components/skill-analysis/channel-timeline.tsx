"use client";

import { useEffect, useRef, useState } from "react";
import { Figure } from "@/components/viz/figure";
import type { ChannelRow, MonthRow } from "@/lib/skill-analysis";
import { channelLane, monthLongLabel, monthPosition, reweightMarker } from "@/lib/skill-analysis-figures";

/** The drawing's narrowest width. Below it the SVG scales down as before;
 *  above it the drawing widens instead of scaling up (see `useDrawWidth`). */
const MIN_W = 720;
const PAD = { l: 210, r: 16, t: 42, b: 30 };
const LANE_H = 66;
const BAR_H = 20;
const BAR_OFFSET = 18;

/**
 * `drawChannels` (`dashboard.html:4022–4163`) — the five routes to an offer
 * drawn against the plan's own month window. A Gantt has no native Recharts
 * chart type, so this is a hand-built diagram in the shared `Figure` frame,
 * the same treatment `MoveTrack` and the two Findings figures get. (And a
 * plain sized `<svg>`, never inside `ResponsiveContainer` — bug #158.)
 *
 * The interesting part is that a route's SHAPE is not a field. It is inferred
 * from prose in `channels[].window` — "closes Dec 2026" ends the lane and
 * earns a hard stop, "decaying" tapers down, "compounds" tapers up. That
 * parsing is `channelLane()`, pure and unit-tested, because a silently
 * mis-parsed window would draw a confident wrong deadline.
 *
 * Both date markers are derived rather than drawn at a fixed offset: `today`
 * from the injected clock, and the reweight decision from the month items
 * themselves ("15 Dec reweight decision"). The source derives these too —
 * its own comment calls them "the two dates that matter, derived from the
 * plan itself" — which makes `figTimeline`'s hardcoded `segW * 3.5` for the
 * same date the odd one out rather than the norm.
 */
/**
 * The width to draw at: the box's own width in px, never under `MIN_W`.
 *
 * Why (2026-11-26 unslop pass): drawn at a fixed 720 units and stretched to
 * the full content width, every label scaled with it. At 1440px the route
 * names were 22px and the month labels 19px, larger than the page title's
 * helper text. Drawing at the measured width keeps one unit = one pixel, so
 * the 11.5px labels stay 11.5px and the extra width goes to the months.
 * `ResizeObserver` reports the first size itself, so no state is set during
 * the effect; without it (jsdom) the drawing stays at `MIN_W`.
 */
function useDrawWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(MIN_W);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      setWidth(Math.max(MIN_W, Math.round(entry.contentRect.width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function ChannelTimeline({
  channels,
  months,
  now,
}: {
  channels: ChannelRow[];
  months: MonthRow[];
  now: number;
}) {
  const [boxRef, W] = useDrawWidth();
  const n = months.length;
  const pw = W - PAD.l - PAD.r;
  const colW = pw / n;
  const H = PAD.t + PAD.b + LANE_H * channels.length;
  const xAt = (i: number, frac = 0) => PAD.l + (i + frac) * colW;

  const lanes = channels.map((ch, li) => {
    const lane = channelLane(ch.window, months);
    const y0 = PAD.t + li * LANE_H;
    const barY = y0 + BAR_OFFSET;
    const x0 = xAt(lane.startIndex);
    const x1 = xAt(lane.endIndex);
    return { ch, lane, y0, barY, x0, x1 };
  });

  const markers: { x: number; label: string; dashed: boolean }[] = [];
  const today = monthPosition(now, months);
  if (today) markers.push({ x: xAt(today.index, today.frac), label: "today", dashed: false });
  const rw = reweightMarker(months);
  const rwPos = rw ? monthPosition(rw.t, months) : null;
  if (rwPos) {
    markers.push({
      x: xAt(rwPos.index, rwPos.frac),
      label: "reweight decision",
      dashed: true,
    });
  }

  return (
    <Figure
      note={
        "Wider bars are routes that build over time. Narrower ones are routes that are closing. " +
        "The dark bar with a stop is the only hard deadline. The dashed line is " +
        (rw ? `${rw.day} ${rw.abbrev}` : "the reweight date") +
        ", when you decide whether to reweight."
      }
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">Each route&apos;s window across the plan</caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Route</th>
              <th className="px-2 py-1 font-medium">Window</th>
              <th className="px-2 py-1 font-medium">Trend</th>
              <th className="px-2 py-1 font-medium">Runs until</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            {lanes.map(({ ch, lane }) => (
              <tr key={ch.route}>
                <td className="px-2 py-1">{ch.route}</td>
                <td className="px-2 py-1">{ch.window}</td>
                <td className="px-2 py-1">
                  {lane.shape === "down"
                    ? "decaying"
                    : lane.shape === "up"
                      ? "compounding"
                      : "steady"}
                </td>
                <td className="px-2 py-1">
                  {lane.closes
                    ? `closes — ${months[Math.min(lane.endIndex, n) - 1].m}`
                    : "open past the window"}
                </td>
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
          aria-label={
            `${channels.length} routes to an offer, drawn against the ${n}-month window from ` +
            `${monthLongLabel(months[0].m)} to ${monthLongLabel(months[n - 1].m)}.`
          }
        >
          {/* month columns */}
          {months.map((m, i) => (
            <g key={m.key}>
              <line
                x1={xAt(i)}
                y1={PAD.t - 14}
                x2={xAt(i)}
                y2={H - PAD.b}
                stroke="var(--border)"
                strokeWidth={1}
              />
              <text x={xAt(i) + 6} y={PAD.t - 20} fontSize={11.5} fill="var(--muted-foreground)">
                {m.m}
              </text>
            </g>
          ))}
          <line
            x1={PAD.l + pw}
            y1={PAD.t - 14}
            x2={PAD.l + pw}
            y2={H - PAD.b}
            stroke="var(--border)"
            strokeWidth={1}
          />

          {lanes.map(({ ch, lane, y0, barY, x0, x1 }) => (
            <g key={ch.route}>
              <line x1={0} y1={y0 - 6} x2={W} y2={y0 - 6} stroke="var(--border)" strokeWidth={1} />

              {lane.shape === "flat" ? (
                <rect
                  x={x0 + 1}
                  y={barY}
                  width={Math.max(2, x1 - x0 - 2)}
                  height={BAR_H}
                  fill="var(--foreground)"
                  // A route with a deadline is the solid one; the open-ended
                  // ones recede, because the deadline is the finding.
                  opacity={lane.closes ? 0.92 : 0.3}
                />
              ) : (
                // A tapering wedge: the bar's own height carries the trend, so
                // no gradient is needed (the source's own note).
                <polygon
                  points={[
                    `${x0 + 1},${barY + BAR_H - (lane.shape === "down" ? BAR_H : 4)}`,
                    `${x1 - 1},${barY + BAR_H - (lane.shape === "down" ? 4 : BAR_H)}`,
                    `${x1 - 1},${barY + BAR_H}`,
                    `${x0 + 1},${barY + BAR_H}`,
                  ].join(" ")}
                  fill="var(--foreground)"
                  opacity={0.34}
                />
              )}

              {lane.closes ? (
                <>
                  <line
                    x1={x1 - 1}
                    y1={barY - 5}
                    x2={x1 - 1}
                    y2={barY + BAR_H + 5}
                    stroke="var(--foreground)"
                    strokeWidth={2.5}
                  />
                  <text
                    x={x1 - 4}
                    y={barY - 8}
                    textAnchor="end"
                    fontSize={11}
                    fontWeight={600}
                    fill="var(--foreground)"
                  >
                    closes
                  </text>
                </>
              ) : null}

              <text x={14} y={y0 + 12} fontSize={13.5} fontWeight={500} fill="var(--foreground)">
                {ch.route}
              </text>
              <text x={14} y={y0 + 27} fontSize={11.5} fill="var(--muted-foreground)">
                {ch.desirability[0].toUpperCase() + ch.desirability.slice(1)}, probability {ch.prob}
              </text>
              <text x={14} y={y0 + 41} fontSize={11.5} fill="var(--muted-foreground)">
                {ch.share}% of effort
              </text>
              <text x={x0 + 4} y={barY + BAR_H + 14} fontSize={11} fill="var(--muted-foreground)">
                {ch.window}
              </text>
            </g>
          ))}

          <line
            x1={0}
            y1={PAD.t + channels.length * LANE_H - 6}
            x2={W}
            y2={PAD.t + channels.length * LANE_H - 6}
            stroke="var(--border)"
            strokeWidth={1}
          />

          {markers.map((mk) => (
            <g key={mk.label}>
              <line
                x1={mk.x}
                y1={PAD.t - 14}
                x2={mk.x}
                y2={H - PAD.b}
                stroke="var(--foreground)"
                strokeWidth={1.5}
                strokeDasharray={mk.dashed ? "4 4" : undefined}
              />
              <text
                x={mk.x + 5}
                y={H - PAD.b + 15}
                fontSize={11}
                fontWeight={600}
                fill="var(--foreground)"
              >
                {mk.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </Figure>
  );
}
