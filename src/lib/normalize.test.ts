import { describe, expect, it } from "vitest";
import { compRange, deadlineLabel, postedLabel, teamLabel } from "./normalize";

describe("compRange", () => {
  it("shows a range when both bounds are known", () => {
    expect(compRange({ lo: 180_000, hi: 280_000 })).toBe("$180K–$280K");
  });

  it("shows a floor with a plus when only lo is known", () => {
    expect(compRange({ lo: 155_000, hi: null })).toBe("$155K+");
  });

  it("returns null when neither bound is known — never fabricates a number", () => {
    expect(compRange({ lo: null, hi: null })).toBeNull();
    // hi alone, with no lo, has no anchor to build a range or a floor from —
    // ported straight from the prototype's `comp()`, which checks lo first.
    expect(compRange({ lo: null, hi: 220_000 })).toBeNull();
  });

  it("rounds to the nearest thousand, matching the prototype's money()", () => {
    expect(compRange({ lo: 179_600, hi: null })).toBe("$180K+");
  });

  it("treats lo: 0 as unknown, not as a real floor of $0", () => {
    // Ported behaviour: `money(v)` is `v ? ... : null`, so a falsy lo (0)
    // renders as absent rather than as "$0K+". A real $0 floor does not occur
    // in this data, but the fallthrough must match the source it was ported
    // from rather than diverge silently.
    expect(compRange({ lo: 0, hi: 200_000 })).toBeNull();
  });
});

describe("deadlineLabel", () => {
  it("prefers a real deadline when present", () => {
    expect(deadlineLabel({ dl: "2026-10-01", stale: "fresh" })).toBe("2026-10-01");
  });

  it("falls back to the staleness band — the common case", () => {
    // 0 of 841 current rows have `dl` set, so this fallback is not an edge
    // case, it is what the column shows almost everywhere.
    expect(deadlineLabel({ dl: null, stale: "aging" })).toBe("aging");
  });

  it("falls back to an em dash when neither is known", () => {
    expect(deadlineLabel({ dl: null, stale: null })).toBe("—");
  });
});

describe("postedLabel", () => {
  it("combines days and staleness", () => {
    expect(postedLabel({ days: 27, stale: "aging" })).toBe("27d · aging");
  });

  it("omits the staleness band when it is not set", () => {
    expect(postedLabel({ days: 3, stale: null })).toBe("3d");
  });

  it("shows an em dash for a never-posted row", () => {
    expect(postedLabel({ days: null, stale: null })).toBe("—");
  });

  it("still shows 0d for a role posted today, not a falsy fallback", () => {
    // days: 0 is a real, meaningful value and must not be treated as absent
    // the way compRange's lo: 0 legitimately is.
    expect(postedLabel({ days: 0, stale: "fresh" })).toBe("0d · fresh");
  });
});

describe("teamLabel", () => {
  it("returns the raw team_size string when present", () => {
    expect(teamLabel({ team_size: "11-50" })).toBe("11-50");
  });

  it("names the unknown state rather than rendering blank", () => {
    expect(teamLabel({ team_size: null })).toBe("team size unknown");
  });
});
