import { describe, expect, it } from "vitest";
import {
  count,
  range,
  filterOptionLabel,
  longDate,
  monthLabel,
  noun,
  plural,
  roundLabel,
  sentence,
  shortDate,
  stalenessLabel,
  socialPlatformLabel,
  teamSize,
} from "./labels";

describe("labels", () => {
  it("turns stored codes into readable labels", () => {
    expect(filterOptionLabel("sen", "mid")).toBe("Mid");
    expect(filterOptionLabel("plat", "smartrecruiters")).toBe("SmartRecruiters");
    expect(filterOptionLabel("wp", "onsite")).toBe("On-site");
    expect(roundLabel("series-a")).toBe("Series A");
    expect(stalenessLabel("very-stale")).toBe("very stale");
  });

  it("falls back to sentence case for a code it has never seen", () => {
    expect(sentence("brand-new_value")).toBe("Brand new value");
    expect(filterOptionLabel("fam", "spatial-computing")).toBe("Spatial computing");
  });
});

describe("counts and plurals (break-ui #4, #5)", () => {
  it("puts thousands separators in every count", () => {
    expect(count(1284)).toBe("1,284");
    expect(count(12840)).toBe("12,840");
  });

  it("uses the singular at exactly one, and the given plural otherwise", () => {
    expect(plural(1, "company", "companies")).toBe("1 company");
    expect(plural(0, "company", "companies")).toBe("0 companies");
    expect(plural(1284, "record", "records")).toBe("1,284 records");
    expect(noun(1, "role", "roles")).toBe("role");
  });
});

describe("dates (break-ui #3, #7)", () => {
  it("shortens a deadline for a table cell and spells it out for the panel", () => {
    expect(shortDate("2026-12-01")).toBe("Dec 1");
    expect(longDate("2026-12-01")).toBe("1 Dec 2026");
  });

  it("passes through a value that is not an ISO date", () => {
    expect(shortDate("rolling")).toBe("rolling");
    expect(longDate(null)).toBeNull();
  });
});

describe("monthLabel", () => {
  it("writes a stored month as 'Nov 2026'", () => {
    expect(monthLabel("2026-11")).toBe("Nov 2026");
    expect(monthLabel("2026-06")).toBe("Jun 2026");
  });
  it("passes anything else through", () => {
    expect(monthLabel("2026")).toBe("2026");
    expect(monthLabel(null)).toBeNull();
  });
});

describe("stage and team labels on Companies", () => {
  it("reads stored stages", () => {
    expect(roundLabel("late-stage")).toBe("Late stage");
    expect(roundLabel("public")).toBe("Public");
  });
  it("adds the thousands separator to a plain team size", () => {
    expect(teamSize("7000")).toBe("7,000");
    expect(teamSize("~30")).toBe("~30");
    expect(teamSize("~1200")).toBe("~1,200");
    expect(teamSize("~6 (YC profile)")).toBe("~6 (YC profile)");
    expect(teamSize(null)).toBeNull();
  });
  it("names a Social post's platform", () => {
    expect(socialPlatformLabel("linkedin")).toBe("LinkedIn");
    expect(socialPlatformLabel("x")).toBe("X");
  });
});

describe("range", () => {
  it("joins two ends with an en dash, and collapses equal ends", () => {
    expect(range(4, 6)).toBe("4–6");
    expect(range(36, 36)).toBe("36");
    expect(range(0, 0)).toBe("0");
    expect(range(1200, 1500)).toBe("1,200–1,500");
  });
});
