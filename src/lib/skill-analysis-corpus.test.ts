import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CUT_LIST_PICK,
  clusterLabel,
  demandRows,
  filterJds,
  groupedFreq,
  lbl,
  money,
  sortClustersByCount,
  sortJds,
  uniqSorted,
} from "./skill-analysis-corpus";
import type { SkillAnalysis } from "./skill-analysis";

const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(process.cwd(), "database/harvest/skill-analysis.json"), "utf8")
);

describe("lbl", () => {
  it("maps a known raw value to its label", () => {
    expect(lbl("stage", "series-a-b")).toBe("series A–B");
    expect(lbl("code", "ships-production")).toBe("ships production code");
    expect(lbl("live", "fetch-blocked")).toBe("unverified");
  });

  it("falls back to the raw value for anything unmapped", () => {
    expect(lbl("domain", "unknown-domain")).toBe("unknown-domain");
  });
});

describe("money", () => {
  it("formats both bounds", () => {
    expect(money(200000, 250000)).toBe("$200K–$250K");
  });

  it("formats a single bound with no dash", () => {
    expect(money(150000, null)).toBe("$150K");
    expect(money(null, 150000)).toBe("$150K");
  });

  it("renders an em dash when neither bound is known — not null, not a blank cell", () => {
    expect(money(null, null)).toBe("—");
  });
});

describe("clusterLabel", () => {
  it("splits letter from name at the source's own offset", () => {
    expect(clusterLabel("A PD no code expectation")).toEqual({
      letter: "A",
      name: "PD no code expectation",
    });
  });
});

describe("sortClustersByCount", () => {
  it("is not already the harvest's order — clusters ship in letter order", () => {
    const letters = harvest.clusters.map((c) => c.key.charAt(0));
    expect(letters).toEqual(["A", "B", "C", "D", "E", "F"]);
    const ns = harvest.clusters.map((c) => c.n);
    expect(ns).not.toEqual([...ns].sort((a, b) => b - a));
  });

  it("sorts descending by count", () => {
    const sorted = sortClustersByCount(harvest.clusters);
    expect(sorted.map((c) => c.n)).toEqual([15, 14, 9, 6, 4, 1]);
  });

  it("does not mutate its input", () => {
    const before = harvest.clusters.map((c) => c.n);
    sortClustersByCount(harvest.clusters);
    expect(harvest.clusters.map((c) => c.n)).toEqual(before);
  });
});

describe("groupedFreq", () => {
  const grouped = groupedFreq(harvest.freq);

  it("covers every row exactly once", () => {
    expect(grouped.reduce((n, g) => n + g.rows.length, 0)).toBe(harvest.freq.length);
  });

  it("orders groups by their own max hard_pct, not alphabetically", () => {
    // "design craft" (max 71) must lead; "engineering practice" (max 6) —
    // alphabetically it would sort before "front-end engineering" — must
    // trail near the bottom instead.
    const names = grouped.map((g) => g.group);
    expect(names[0]).toBe("design craft");
    expect(names.indexOf("engineering practice")).toBeGreaterThan(names.indexOf("design craft"));
    expect(names.indexOf("engineering practice")).toBeGreaterThan(
      names.indexOf("front-end engineering")
    );
  });

  it("orders each group's rows by hard_pct, then raw_pct, descending", () => {
    for (const g of grouped) {
      for (let i = 1; i < g.rows.length; i++) {
        const prev = g.rows[i - 1];
        const cur = g.rows[i];
        const ok =
          prev.hard_pct > cur.hard_pct ||
          (prev.hard_pct === cur.hard_pct && prev.raw_pct >= cur.raw_pct);
        expect(ok).toBe(true);
      }
    }
  });
});

describe("CUT_LIST_PICK / demandRows", () => {
  it("all seven still exist in the current freq data", () => {
    // Verified in 15e per the phase spec's own instruction, not assumed
    // frozen from the prototype.
    for (const name of CUT_LIST_PICK) {
      expect(harvest.freq.some((f) => f.capability === name)).toBe(true);
    }
  });

  it("reads live hard_pct for each pick, including the two genuine zeros", () => {
    const rows = demandRows(harvest.freq);
    expect(rows).toHaveLength(7);
    expect(rows.find((r) => r.capability === "visual & UI craft")?.hardPct).toBe(71);
    expect(rows.find((r) => r.capability === "automated testing")?.hardPct).toBe(0);
    expect(rows.find((r) => r.capability === "CI/CD & deployment")?.hardPct).toBe(0);
  });

  it("falls back to 0 rather than throwing for a name absent from freq", () => {
    const rows = demandRows(harvest.freq.filter((f) => f.capability !== "visual & UI craft"));
    expect(rows.find((r) => r.capability === "visual & UI craft")?.hardPct).toBe(0);
  });
});

describe("filterJds", () => {
  it("passes everything when every filter is empty", () => {
    expect(filterJds(harvest.jds, {
      archetype: "", seniority: "", stage: "", domain: "", code: "", live: "", q: "",
    })).toHaveLength(harvest.jds.length);
  });

  it("filters on a single field", () => {
    const rows = filterJds(harvest.jds, { ...emptyFilters(), stage: "big-tech" });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.stage === "big-tech")).toBe(true);
  });

  it("combines multiple filters as AND, not OR", () => {
    const rows = filterJds(harvest.jds, {
      ...emptyFilters(),
      domain: "fintech",
      code: "ships-production",
    });
    expect(rows.every((r) => r.domain === "fintech" && r.code === "ships-production")).toBe(true);
  });

  it("searches company and role, case-insensitively", () => {
    const target = harvest.jds[0];
    const rows = filterJds(harvest.jds, { ...emptyFilters(), q: target.company.toUpperCase() });
    expect(rows.some((r) => r.company === target.company)).toBe(true);
  });

  it("returns nothing rather than throwing when nothing matches", () => {
    expect(filterJds(harvest.jds, { ...emptyFilters(), q: "no such company anywhere" })).toEqual([]);
  });
});

describe("uniqSorted", () => {
  it("returns every distinct value, sorted, no duplicates", () => {
    const stages = uniqSorted(harvest.jds, "stage");
    expect(new Set(stages).size).toBe(stages.length);
    expect(stages).toEqual([...stages].sort());
  });
});

describe("sortJds", () => {
  it("sorts comp with missing comp_low treated as -1, sinking to the bottom descending", () => {
    const rows = sortJds(harvest.jds, { key: "comp", dir: -1 });
    const withNoComp = harvest.jds.filter((j) => j.comp_low == null);
    if (withNoComp.length) {
      const lastN = rows.slice(-withNoComp.length);
      expect(lastN.every((r) => r.comp_low == null)).toBe(true);
    }
  });

  it("breaks every tie by company name, explicitly", () => {
    const rows = sortJds(harvest.jds, { key: "archetype", dir: 1 });
    for (let i = 1; i < rows.length; i++) {
      if (rows[i - 1].archetype === rows[i].archetype) {
        expect(rows[i - 1].company.localeCompare(rows[i].company)).toBeLessThanOrEqual(0);
      }
    }
  });

  it("reverses order when dir flips", () => {
    const asc = sortJds(harvest.jds, { key: "company", dir: 1 }).map((j) => j.company);
    const desc = sortJds(harvest.jds, { key: "company", dir: -1 }).map((j) => j.company);
    expect(desc).toEqual([...asc].reverse());
  });

  it("does not mutate its input", () => {
    const before = harvest.jds.map((j) => j.company);
    sortJds(harvest.jds, { key: "domain", dir: 1 });
    expect(harvest.jds.map((j) => j.company)).toEqual(before);
  });
});

function emptyFilters() {
  return { archetype: "", seniority: "", stage: "", domain: "", code: "", live: "", q: "" };
}
