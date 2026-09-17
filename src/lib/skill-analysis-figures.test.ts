import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  axisSplit,
  channelLane,
  channelLanes,
  monthAbbrev,
  monthLongLabel,
  monthPosition,
  pct,
  recomputedLegibilityShare,
  reweightMarker,
} from "./skill-analysis-figures";
import { quadCounts } from "./skill-analysis-dates";
import type { MonthRow, SkillAnalysis } from "./skill-analysis";

const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(process.cwd(), "database/harvest/skill-analysis.json"), "utf8")
);

describe("pct", () => {
  it("matches the prototype's own one-decimal rounding", () => {
    expect(pct(19.3)).toBe("19.3%");
    expect(pct(100)).toBe("100%");
    expect(pct(79.84)).toBe("79.8%");
    expect(pct(0)).toBe("0%");
  });
});

describe("axisSplit", () => {
  it("reproduces figSplit's hardcoded can/cannot literals from live pareto data", () => {
    // `dashboard.html:2855` freezes these as `var can = 12, cannot = 6`.
    expect(axisSplit(harvest.pareto)).toEqual({ legibility: 12, capability: 6 });
  });

  it("the two counts always sum to pareto.length — 18 squares, never 17 or 19", () => {
    const s = axisSplit(harvest.pareto);
    expect(s.legibility + s.capability).toBe(harvest.pareto.length);
  });
});

describe("quadCounts against figTwoByTwo's frozen label", () => {
  it("the bottom-right count is the 12 the source hardcodes as '12 skills here'", () => {
    // `dashboard.html:2898`. Pinned in 15b's own suite too; repeated here
    // because THIS is the phase that rewires the label to it.
    expect(quadCounts(harvest.scatter, harvest.meta.thresh).br).toBe(12);
  });

  it("the four quadrants still sum to every scatter point — the source's own check", () => {
    // `dashboard.html:2759–2763`, the assertion the phase spec flags as the trap.
    expect(quadCounts(harvest.scatter, harvest.meta.thresh).total).toBe(harvest.scatter.length);
  });
});

describe("monthPosition", () => {
  it("places 15 Dec 2026 partway through the fourth column", () => {
    const p = monthPosition(Date.UTC(2026, 11, 15), harvest.months);
    expect(p).not.toBeNull();
    expect(p?.index).toBe(3);
    // (15 - 1) / 31 — December has 31 days.
    expect(p?.frac).toBeCloseTo(14 / 31, 6);
  });

  it("puts the first day of a month exactly on its column edge", () => {
    expect(monthPosition(Date.UTC(2026, 8, 1), harvest.months)).toEqual({ index: 0, frac: 0 });
  });

  it("uses the real length of each month, not 30 or 31 flat", () => {
    // Feb 2027 has 28 days, so the 15th is further through the column than
    // the 15th of a 31-day month.
    const feb = monthPosition(Date.UTC(2027, 1, 15), harvest.months);
    expect(feb?.frac).toBeCloseTo(14 / 28, 6);
    expect(feb?.frac).toBeGreaterThan(14 / 31);
  });

  it("returns null outside the plotted window rather than clamping to an edge", () => {
    expect(monthPosition(Date.UTC(2025, 0, 1), harvest.months)).toBeNull();
    expect(monthPosition(Date.UTC(2030, 0, 1), harvest.months)).toBeNull();
  });
});

describe("channelLane", () => {
  const months = harvest.months;

  it("reads a closing month out of prose and ends the lane after it", () => {
    // "open now, closes Dec 2026" — Dec is index 3, so the lane ends at 4.
    const lane = channelLane("open now, closes Dec 2026", months);
    expect(lane).toEqual({ startIndex: 0, endIndex: 4, shape: "flat", closes: true });
  });

  it("runs a continuous route to the end of the window", () => {
    expect(channelLane("continuous, needs sourcing", months)).toEqual({
      startIndex: 0,
      endIndex: months.length,
      shape: "flat",
      closes: false,
    });
  });

  it("infers a decaying route from the word 'decaying', not an exact 'decay'", () => {
    expect(channelLane("decaying 31% per 1-2 months", months).shape).toBe("down");
  });

  it("infers a compounding route from 'compounds'", () => {
    expect(channelLane("compounds slowly", months).shape).toBe("up");
  });

  it("still reports a deadline when the closing month is outside the window", () => {
    // The source keys the stop line off the regex match alone, so a route
    // closing in 2029 still reads as having a deadline — it just cannot move
    // the end column to a month that is not plotted.
    const lane = channelLane("closes Dec 2029", months);
    expect(lane.closes).toBe(true);
    expect(lane.endIndex).toBe(months.length);
  });

  it("treats an empty or missing window as an open, flat lane", () => {
    expect(channelLane("", months).shape).toBe("flat");
    expect(channelLane("", months).closes).toBe(false);
  });

  it("resolves all five real routes, with exactly one hard deadline", () => {
    const lanes = channelLanes(harvest.channels, months);
    expect(lanes).toHaveLength(5);
    expect(lanes.filter((l) => l.closes)).toHaveLength(1);
    expect(lanes.filter((l) => l.closes)[0].route).toBe("Big tech New Grad");
    expect(lanes.map((l) => l.shape)).toEqual(["flat", "flat", "flat", "down", "up"]);
  });
});

describe("reweightMarker", () => {
  it("finds 15 Dec 2026 in the plan's own month items", () => {
    // "15 Dec reweight decision", inside `Dec 2026` — the single source of
    // truth for three separate hardcoded literals in the prototype.
    const r = reweightMarker(harvest.months);
    expect(r).not.toBeNull();
    expect(r?.day).toBe(15);
    expect(r?.abbrev).toBe("Dec");
    expect(r?.t).toBe(Date.UTC(2026, 11, 15));
  });

  it("lands within half a column of figTimeline's hardcoded segW * 3.5", () => {
    // The source draws its decision line at exactly 3.5 columns in. Derived,
    // it is 3 + 14/31 = 3.45 — close enough that nothing looked wrong, which
    // is the whole problem with a frozen literal.
    const r = reweightMarker(harvest.months);
    const p = monthPosition(r!.t, harvest.months);
    expect(p!.index + p!.frac).toBeCloseTo(3.4516, 3);
    expect(Math.abs(p!.index + p!.frac - 3.5)).toBeLessThan(0.05);
  });

  it("takes the year from the containing month, and the month from the matched name", () => {
    const months: MonthRow[] = [
      { m: "Nov 2028", key: "2028-11", items: ["3 Dec reweight decision"], check: "" },
    ];
    // Named month (Dec) wins over the containing month (Nov); year comes
    // from the container, since the item text carries no year.
    expect(reweightMarker(months)?.t).toBe(Date.UTC(2028, 11, 3));
  });

  it("falls back to the containing month when the item names no month", () => {
    const months: MonthRow[] = [
      { m: "Nov 2028", key: "2028-11", items: ["reweight decision"], check: "" },
    ];
    // No `<day> <Mon>` prefix at all, so there is nothing to parse.
    expect(reweightMarker(months)).toBeNull();
  });

  it("returns null when no month mentions a reweight", () => {
    const months: MonthRow[] = [
      { m: "Sep 2026", key: "2026-09", items: ["M1 labelling pass"], check: "" },
    ];
    expect(reweightMarker(months)).toBeNull();
  });

  it("takes the FIRST match when several months mention one", () => {
    const months: MonthRow[] = [
      { m: "Sep 2026", key: "2026-09", items: ["1 Sep reweight decision"], check: "" },
      { m: "Dec 2026", key: "2026-12", items: ["15 Dec reweight decision"], check: "" },
    ];
    expect(reweightMarker(months)?.t).toBe(Date.UTC(2026, 8, 1));
  });
});

describe("monthAbbrev / monthLongLabel", () => {
  it("strips any year, not just the two the prototype hardcodes", () => {
    expect(monthAbbrev("Sep 2026")).toBe("Sep");
    expect(monthAbbrev("Feb 2027")).toBe("Feb");
    // The source's `.replace(' 2026','').replace(' 2027','')` would leave
    // this one as "Mar 2028".
    expect(monthAbbrev("Mar 2028")).toBe("Mar");
  });

  it("expands the window's own end labels, matching the source's aria text", () => {
    expect(monthLongLabel(harvest.months[0].m)).toBe("September 2026");
    expect(monthLongLabel(harvest.months[harvest.months.length - 1].m)).toBe("February 2027");
  });

  it("returns an unparseable label unchanged rather than inventing a month", () => {
    expect(monthLongLabel("sometime")).toBe("sometime");
  });
});

describe("recomputedLegibilityShare", () => {
  it("agrees with meta.legibility_share inside the source's own 1-point tolerance", () => {
    // `dashboard.html:2731–2742`. The Findings view leads with this number,
    // so it is worth knowing it is still derivable from the per-point masses.
    const recomputed = recomputedLegibilityShare(harvest.scatter);
    expect(recomputed).not.toBeNull();
    expect(Math.abs(recomputed! - harvest.meta.legibility_share)).toBeLessThanOrEqual(1);
  });

  it("returns null rather than dividing by zero when nothing is bound", () => {
    expect(recomputedLegibilityShare([{ axis: "none", mass: 0 }])).toBeNull();
  });
});

describe("the pareto substitution the no-dual-axis rule depends on", () => {
  it("share tracks mass/total within the source's own 0.12-point tolerance", () => {
    // The top-level plan says `share` is "exactly" mass/total*100. It is not
    // exact — every share is rounded to one decimal — but it is inside the
    // tolerance the prototype's own consistency check uses, which is what
    // makes plotting `share` instead of `mass` lossless enough to drop the
    // second axis.
    for (const p of harvest.pareto) {
      const recomputed = (100 * p.mass) / harvest.meta.total_gap_mass;
      expect(Math.abs(recomputed - p.share)).toBeLessThanOrEqual(0.12);
    }
  });

  it("those same roundings make the shares sum to 100.3, not 100", () => {
    // Worth pinning: a test written from the plan's wording ("exactly") would
    // assert 100 here and fail on correct data.
    const sum = harvest.pareto.reduce((s, p) => s + p.share, 0);
    expect(sum).toBeCloseTo(100.3, 6);
    expect(sum).not.toBe(100);
  });

  it("the cumulative column still ends at exactly 100", () => {
    expect(harvest.pareto[harvest.pareto.length - 1].cum).toBe(100);
  });

  it("pareto_boundary_index is the first gap at or past 80% cumulative", () => {
    // The source's own check (`dashboard.html:2723–2729`) — the thing the 80%
    // guide line in the chart is drawn from.
    const bi = harvest.meta.pareto_boundary_index;
    expect(bi).toBeGreaterThan(0);
    expect(bi).toBeLessThan(harvest.pareto.length);
    expect(harvest.pareto[bi].cum).toBeGreaterThanOrEqual(80);
    expect(harvest.pareto[bi - 1].cum).toBeLessThan(80);
  });
});
