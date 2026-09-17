import { parseAbbrevMonth } from "./skill-analysis-dates";
import type { ChannelRow, MonthRow, ParetoRow } from "./skill-analysis";

/**
 * Pure geometry/derivation helpers for the four "read once" figures
 * (`figSplit`, `figTwoByTwo`, `figTimeline`, `drawChannels`).
 *
 * Every function here exists because the prototype computed the same thing
 * inside a draw callback, or — in four places — did not compute it at all and
 * hardcoded the answer. Pulling them out makes each one independently
 * testable, which matters more here than anywhere else in the port: these are
 * the numbers the analysis *is*, and a wrong one renders as a confident,
 * plausible, silently different picture.
 */

/** `pct` (`dashboard.html:2603`) — one decimal place, trailing `%`. */
export function pct(v: number): string {
  return `${Math.round(v * 10) / 10}%`;
}

/**
 * `figSplit`'s two hardcoded literals (`var can = 12, cannot = 6`,
 * `dashboard.html:2855`) as the live aggregate they actually are: `pareto`
 * grouped by binding axis. Measured against the committed harvest in 15a and
 * again here — `{legibility: 12, capability: 6}`, 18 squares, matching
 * `pareto.length`. Correct-but-frozen in the source, which is exactly why it
 * looks fine today and would quietly stop being true after a re-score.
 */
export function axisSplit(pareto: ParetoRow[]): { legibility: number; capability: number } {
  let legibility = 0;
  let capability = 0;
  for (const p of pareto) {
    if (p.axis === "legibility") legibility++;
    else capability++;
  }
  return { legibility, capability };
}

/**
 * The month column a date falls in, plus how far through that column it sits
 * — `markDate`'s own position maths (`dashboard.html:4136–4139`), where the
 * fraction is `(day - 1) / daysInMonth`. Returns `null` when the date is
 * outside the window the plan covers, which is the source's `if (i < 0)
 * return` guard: a marker with nowhere to go is dropped, not clamped to an
 * edge where it would assert a month it does not belong to.
 */
export function monthPosition(
  t: number,
  months: MonthRow[]
): { index: number; frac: number } | null {
  const d = new Date(t);
  const year = d.getUTCFullYear();
  const monthIndex = d.getUTCMonth();
  const index = months.findIndex((m) => {
    const pm = parseAbbrevMonth(m.m);
    return pm != null && pm.monthIndex === monthIndex && pm.year === year;
  });
  if (index < 0) return null;
  // Day 0 of the NEXT month is the last day of this one — the source's own
  // trick for "how many days does this month have".
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return { index, frac: (d.getUTCDate() - 1) / daysInMonth };
}

export type ChannelShape = "flat" | "up" | "down";

export type ChannelLane = {
  /** Inclusive first month column. Always 0 — every route is open today. */
  startIndex: number;
  /** EXCLUSIVE last column: `months.length` when the route never closes. */
  endIndex: number;
  shape: ChannelShape;
  /**
   * True when the window text names a closing month at all — deliberately
   * NOT "and that month is inside the window". The source keys both the hard
   * stop line and the full-opacity bar off the regex match alone
   * (`cl ? .92 : .3`, `dashboard.html:4083`, `4099`), and only moves the end
   * column when the month also resolves. A route closing outside the plotted
   * window therefore still reads as a route with a deadline, which is the
   * honest rendering of it.
   */
  closes: boolean;
};

/**
 * `drawChannels`' window parsing (`dashboard.html:4069–4078`). The shape of a
 * route over time is not a field — it is inferred from prose in
 * `channels[].window`, which is why this needs porting rather than reading:
 *
 *   "open now, closes Dec 2026"     -> flat, closes, ends after Dec
 *   "continuous, needs sourcing"    -> flat, open to the end
 *   "decaying 31% per 1-2 months"   -> down  (a tapering wedge)
 *   "compounds slowly"              -> up
 *
 * Matched case-insensitively on `/decay/` and `/compound/` as substrings, so
 * "decaying" and "compounds" both hit — the source's own looseness, kept
 * because the data is authored prose and a stricter match would silently
 * drop a lane's trend the first time someone writes "decays".
 */
export function channelLane(window: string, months: MonthRow[]): ChannelLane {
  const w = (window ?? "").toLowerCase();
  const n = months.length;
  let endIndex = n;

  const cl = /closes\s+([a-z]{3})[a-z]*\s+(\d{4})/.exec(w);
  if (cl) {
    // "dec" -> "Dec", then resolved through the SAME parser the month labels
    // use, rather than a second copy of the abbreviation table.
    const abbrev = cl[1].charAt(0).toUpperCase() + cl[1].slice(1, 3);
    const target = parseAbbrevMonth(`${abbrev} ${cl[2]}`);
    if (target) {
      const idx = months.findIndex((m) => {
        const pm = parseAbbrevMonth(m.m);
        return pm != null && pm.monthIndex === target.monthIndex && pm.year === target.year;
      });
      if (idx >= 0) endIndex = idx + 1;
    }
  }

  const shape: ChannelShape = /decay/.test(w) ? "down" : /compound/.test(w) ? "up" : "flat";
  return { startIndex: 0, endIndex, shape, closes: cl != null };
}

/**
 * The reweight decision date, parsed out of the plan's own month items
 * (`dashboard.html:4152–4161`) — "15 Dec reweight decision" in `Dec 2026`.
 * The FIRST match across all months wins, matching the source's `if (r &&
 * !rw)` guard.
 *
 * This is the derivation that retires THREE frozen literals at once:
 * `drawChannels`' dashed marker, `figTimeline`'s hardcoded `segW * 3.5`
 * x-position, and `figTimeline`'s hardcoded `'15 Dec — decide whether to
 * change tack'` label text (`:2988`).
 */
export function reweightMarker(months: MonthRow[]): { t: number; day: number; abbrev: string } | null {
  for (const m of months) {
    const pm = parseAbbrevMonth(m.m);
    if (!pm) continue;
    for (const item of m.items) {
      // `[\s\S]*` for the source's `[^]*` — the same "any character including
      // a newline" intent, spelled portably.
      const r = /(\d{1,2})\s+([A-Z][a-z]{2})\b[\s\S]*reweight/.exec(item);
      if (!r) continue;
      const named = parseAbbrevMonth(`${r[2]} ${pm.year}`);
      const monthIndex = named ? named.monthIndex : pm.monthIndex;
      return {
        t: Date.UTC(pm.year, monthIndex, Number(r[1])),
        day: Number(r[1]),
        abbrev: r[2],
      };
    }
  }
  return null;
}

/**
 * `"Sep 2026"` -> `"Sep"`. The source does this with two hardcoded year
 * replacements (`.replace(' 2026','').replace(' 2027','')`,
 * `dashboard.html:2980`), which silently stops stripping the year the moment
 * the plan crosses into 2028. Taking the abbreviation the label already
 * starts with is the same result without the expiry date.
 */
export function monthAbbrev(label: string): string {
  return label.split(" ")[0];
}

/** `"Sep 2026"` -> `"September 2026"`, for the timeline's own aria-label
 *  (which the source hardcodes as "September 2026 to February 2027"). */
export function monthLongLabel(label: string): string {
  const pm = parseAbbrevMonth(label);
  if (!pm) return label;
  const full = new Date(Date.UTC(pm.year, pm.monthIndex, 1)).toLocaleString("en-US", {
    month: "long",
    timeZone: "UTC",
  });
  return `${full} ${pm.year}`;
}

/**
 * The share of gap mass bound by legibility, recomputed from `scatter` — the
 * source's OWN consistency check on `meta.legibility_share`
 * (`dashboard.html:2731–2742`), which it tolerates to within 1 percentage
 * point. Exposed as a helper because the Findings view leads with that
 * number as its headline claim, and a headline is the worst place to discover
 * a stale aggregate.
 */
export function recomputedLegibilityShare(
  scatter: { axis: string; mass: number }[]
): number | null {
  let mLeg = 0;
  let mCap = 0;
  for (const p of scatter) {
    if (p.axis === "legibility") mLeg += p.mass;
    else if (p.axis === "capability") mCap += p.mass;
  }
  const denom = mLeg + mCap;
  if (denom === 0) return null;
  return (100 * mLeg) / denom;
}

/** Every channel lane, resolved against the plan's months in one pass. */
export function channelLanes(
  channels: ChannelRow[],
  months: MonthRow[]
): (ChannelLane & { route: string })[] {
  return channels.map((c) => ({ route: c.route, ...channelLane(c.window, months) }));
}
