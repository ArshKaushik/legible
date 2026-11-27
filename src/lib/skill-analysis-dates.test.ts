import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  currentMonth,
  dueText,
  formatISODate,
  parseAbbrevMonth,
  parseISODate,
  quadCounts,
} from "./skill-analysis-dates";
import type { MonthRow, SkillAnalysis } from "./skill-analysis";

const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(process.cwd(), "database/harvest/skill-analysis.json"), "utf8")
);

describe("parseAbbrevMonth", () => {
  it("parses the real harvest's own format", () => {
    expect(parseAbbrevMonth("Sep 2026")).toEqual({
      monthIndex: 8,
      year: 2026,
      t: Date.UTC(2026, 8, 1),
    });
  });

  it("rejects the full month name — the exact drift this format guards against", () => {
    expect(parseAbbrevMonth("September 2026")).toBeNull();
  });

  it("rejects garbage without throwing", () => {
    expect(parseAbbrevMonth("")).toBeNull();
    expect(parseAbbrevMonth("Sometime soon")).toBeNull();
    expect(parseAbbrevMonth("Xxx 2026")).toBeNull(); // not a real abbreviation
  });
});

describe("parseISODate / formatISODate", () => {
  it("round-trips a real deadline", () => {
    const iso = harvest.queue[0].deadline;
    expect(parseISODate(iso)).not.toBeNull();
    expect(formatISODate(iso)).toBe("15 Sep 2026");
  });

  it("formatISODate returns the input unchanged when it does not parse — the prototype's own fallback", () => {
    expect(formatISODate("ongoing")).toBe("ongoing");
  });

  it("parseISODate returns null for non-ISO strings", () => {
    expect(parseISODate("ongoing")).toBeNull();
    expect(parseISODate(null)).toBeNull();
    expect(parseISODate(undefined)).toBeNull();
  });
});

describe("dueText", () => {
  it("says 'today' for a deadline that is today", () => {
    const now = Date.UTC(2026, 8, 15);
    expect(dueText("2026-09-15", now)).toBe("today");
  });

  it("says 'in N days' for a future deadline, with correct pluralisation", () => {
    const now = Date.UTC(2026, 8, 14);
    expect(dueText("2026-09-15", now)).toBe("in 1 day");
    expect(dueText("2026-09-17", now)).toBe("in 3 days");
  });

  it("says 'N days overdue' for a past deadline, with correct pluralisation", () => {
    const now = Date.UTC(2026, 8, 16);
    expect(dueText("2026-09-15", now)).toBe("1 day overdue");
    const now2 = Date.UTC(2026, 8, 20);
    expect(dueText("2026-09-15", now2)).toBe("5 days overdue");
  });

  it("returns null for 'ongoing' and unparseable deadlines, not a wrong date", () => {
    expect(dueText("ongoing", Date.now())).toBeNull();
  });

  it("compares by UTC calendar day, not by elapsed milliseconds", () => {
    // 23:59 UTC on the 14th and 00:01 UTC on the 15th are 2 minutes apart in
    // real time but different CALENDAR days — "today" must track the day,
    // not a 24h window, or a deadline could read "in 1 day" at 23:58 and
    // "today" one minute later for the wrong reason.
    const lateOnThe14th = Date.UTC(2026, 8, 14, 23, 59);
    expect(dueText("2026-09-15", lateOnThe14th)).toBe("in 1 day");
  });
});

describe("currentMonth", () => {
  const months: MonthRow[] = [
    { m: "Sep 2026", items: [], check: "", key: "2026-09" },
    { m: "Oct 2026", items: [], check: "", key: "2026-10" },
    { m: "Nov 2026", items: [], check: "", key: "2026-11" },
  ];

  it("matches the exact current month", () => {
    const now = Date.UTC(2026, 9, 15); // October
    expect(currentMonth(months, now)).toEqual({ index: 1, month: months[1] });
  });

  it("falls through to the first month at or after today when there is no exact match", () => {
    // Today is August 2026 — before every month in the list.
    const now = Date.UTC(2026, 7, 1);
    expect(currentMonth(months, now)).toEqual({ index: 0, month: months[0] });
  });

  it("falls through to the LAST month when today is past every month in the data", () => {
    const now = Date.UTC(2027, 5, 1); // June 2027, past November 2026
    expect(currentMonth(months, now)).toEqual({ index: 2, month: months[2] });
  });

  it("the real harvest's six months, checked against a date inside the range", () => {
    const now = Date.UTC(2026, 9, 1); // October 2026 — the second month
    expect(currentMonth(harvest.months, now).month.m).toBe("Oct 2026");
  });
});

describe("quadCounts", () => {
  it("uses strict `>`, not `>=` — the prototype's own operator", () => {
    // A point sitting exactly ON the threshold on both axes must NOT count
    // as top-right; it falls to bottom-left.
    const onThreshold = [{ cap: 2.5, leg: 2.5, mass: 1 }];
    expect(quadCounts(onThreshold, 2.5)).toMatchObject({ tr: 0, br: 0, tl: 0, bl: 1 });
  });

  it("sorts four quadrants correctly", () => {
    const points = [
      { cap: 3, leg: 3, mass: 1 }, // tr
      { cap: 3, leg: 1, mass: 2 }, // br
      { cap: 1, leg: 3, mass: 3 }, // tl
      { cap: 1, leg: 1, mass: 4 }, // bl
    ];
    expect(quadCounts(points, 2.5)).toEqual({
      tr: 1, br: 1, tl: 1, bl: 1,
      trMass: 1, brMass: 2, tlMass: 3, blMass: 4,
      total: 4,
    });
  });

  it("reproduces the committed harvest's own quadrant split", () => {
    // Measured directly against the real data during 15a: tr 14 / br 12 / tl 3 / bl 6.
    const q = quadCounts(harvest.scatter, harvest.meta.thresh);
    expect(q).toMatchObject({ tr: 14, br: 12, tl: 3, bl: 6, total: 35 });
  });

  it("br's count is exactly figSplit's hardcoded `can` and figTwoByTwo's hardcoded label", () => {
    // Both prototype literals (`dashboard.html:2855`, `:2898`) are this
    // number — verified in 15a, reused here as the regression pin for 15c.
    const q = quadCounts(harvest.scatter, harvest.meta.thresh);
    expect(q.br).toBe(12);
  });
});
