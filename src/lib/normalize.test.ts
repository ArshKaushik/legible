import { describe, expect, it } from "vitest";
import { compRange, postedLabel, teamLabel } from "./normalize";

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

describe("postedLabel", () => {
  // Merged with the former deadlineLabel during 3c: looking at the rendered
  // table showed Deadline displaying the exact same staleness word Posted
  // already carried, because `dl` (a real stated deadline) is non-null on
  // 0 of the current 841 rows. The master plan's own "judgement calls"
  // section flagged this redundancy and left the merge as a decision.

  it("combines days and staleness — the common case (0 of 841 rows have a real dl)", () => {
    expect(postedLabel({ days: 27, stale: "aging", dl: null })).toBe("27d · aging");
  });

  it("omits the staleness band when it is not set", () => {
    expect(postedLabel({ days: 3, stale: null, dl: null })).toBe("3d");
  });

  it("says when a posting is closed or unverified, in place of staleness (the Live column is gone)", () => {
    expect(postedLabel({ days: 62, stale: "very-stale", dl: null, live: "closed" })).toBe("62d · closed");
    expect(postedLabel({ days: 5, stale: "fresh", dl: null, live: "unverified" })).toBe("5d · unverified");
    expect(postedLabel({ days: null, stale: null, dl: null, live: "closed" })).toBe("Closed");
    expect(postedLabel({ days: 27, stale: "aging", dl: null, live: "live" })).toBe("27d · aging");
  });

  it("shows an em dash for a never-posted row", () => {
    expect(postedLabel({ days: null, stale: null, dl: null })).toBe("—");
  });

  it("still shows 0d for a role posted today, not a falsy fallback", () => {
    // days: 0 is a real, meaningful value and must not be treated as absent
    // the way compRange's lo: 0 legitimately is.
    expect(postedLabel({ days: 0, stale: "fresh", dl: null })).toBe("0d · fresh");
  });

  it("prefers a real deadline over the staleness word when one exists", () => {
    // The rare/future case: a real dl is a stronger signal than "62d old,
    // stale", and the merge must not silently drop it if the harvest ever
    // produces one again.
    expect(postedLabel({ days: 62, stale: "stale", dl: "2026-10-01" })).toBe(
      "62d · due Oct 1"
    );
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
