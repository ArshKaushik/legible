import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { Facets, JobRow } from "./job";
import {
  buildFilterParsers,
  defaultFilters,
  describeActiveFilters,
  rowPasses,
  type Filters,
  type FilterableJob,
} from "./filters";

/**
 * A row built from sensible defaults, overridden per test. Mirrors the
 * fixture pattern already used in `columns.test.ts` and `sort.test.tsx`.
 */
const row = (o: Partial<FilterableJob> & { id: string }): FilterableJob =>
  ({
    i: 0, co: "Acme", t: "Designer", fam: "product", arch: "A", sen: "mid",
    tsen: "mid", yoe: null, loc: null, workplace: null, lo: null, hi: null,
    plat: "greenhouse", ats: "greenhouse", fric: "low", ai: "no", aitool: "no",
    code: "", spons: "unstated", fit: 70, fitc: {}, pri: 3, pric: {},
    live: "live", kind: "full-time", origin: "", postedISO: null, days: 10,
    stale: "fresh", dl: null, dlk: null, start: null, startx: null, url: null,
    src: "", alsocorpus: false, legacyKey: "", ...o,
  }) as JobRow;

const FACETS: Facets = {
  fam: ["product", "engineering"],
  arch: ["A", "B"],
  sen: ["mid", "senior"],
  plat: ["greenhouse", "ashby"],
  fric: ["low", "high"],
  live: ["live", "closed", "unverified"],
  kind: ["full-time", "internship"],
  spons: ["unstated", "explicit-yes"],
};

const DEFAULTS: Filters = defaultFilters(buildFilterParsers(FACETS));

describe("buildFilterParsers / defaultFilters", () => {
  it("is the single source of defaults — no value is restated elsewhere", () => {
    expect(DEFAULTS).toEqual({
      q: "", fam: "", arch: "", sen: "", plat: "", fric: "", kind: "",
      spons: "", ai: "", wp: "", live: "live", fit: 60, fresh: 0, comp: 0,
      hideDone: false,
    });
  });

  it("degrades a stale/unknown value to the default instead of throwing", () => {
    const parsers = buildFilterParsers(FACETS);
    expect(parsers.fam.parse("deleted-family")).toBeNull();
    expect(parsers.sen.parse("mid")).toBe("mid");
  });

  it("builds ai and wp from a literal array, since neither has a harvest facet", () => {
    const parsers = buildFilterParsers(FACETS);
    expect(parsers.ai.parse("yes")).toBe("yes");
    expect(parsers.ai.parse("maybe")).toBeNull();
    expect(parsers.wp.parse("remote")).toBe("remote");
    expect(parsers.wp.parse("space")).toBeNull();
  });

  it("tolerates an empty facets object rather than crashing", () => {
    const parsers = buildFilterParsers({} as Facets);
    expect(parsers.fam.parse("anything")).toBeNull();
  });
});

describe("rowPasses — every scalar filter, ported from pass()", () => {
  const base = row({ id: "a_1" });

  it("passes everything through the defaults", () => {
    expect(rowPasses(base, 0, DEFAULTS, null)).toBe(true);
  });

  for (const [key, value, matchRow, mismatchRow] of [
    ["live", "live", { live: "live" }, { live: "closed" }],
    ["fam", "product", { fam: "product" }, { fam: "engineering" }],
    ["arch", "A", { arch: "A" }, { arch: "B" }],
    ["sen", "mid", { sen: "mid" }, { sen: "senior" }],
    ["plat", "greenhouse", { plat: "greenhouse" }, { plat: "ashby" }],
    ["fric", "low", { fric: "low" }, { fric: "high" }],
    ["kind", "full-time", { kind: "full-time" }, { kind: "internship" }],
    ["spons", "unstated", { spons: "unstated" }, { spons: "explicit-yes" }],
    ["ai", "yes", { ai: "yes" }, { ai: "no" }],
  ] as const) {
    it(`filters on ${key}`, () => {
      const filters = { ...DEFAULTS, [key]: value };
      expect(rowPasses(row({ id: "m", ...matchRow }), 0, filters, null)).toBe(true);
      expect(rowPasses(row({ id: "x", ...mismatchRow }), 0, filters, null)).toBe(false);
    });
  }

  it("filters on workplace — the control the prototype never had (bug #9)", () => {
    const filters = { ...DEFAULTS, wp: "remote" as const };
    expect(rowPasses(row({ id: "m", workplace: "remote" }), 0, filters, null)).toBe(true);
    expect(rowPasses(row({ id: "x", workplace: "hybrid" }), 0, filters, null)).toBe(false);
    // A row with no workplace signal at all must not silently match "remote".
    expect(rowPasses(row({ id: "n", workplace: null }), 0, filters, null)).toBe(false);
  });

  it("fit is a floor, not an equality match", () => {
    const filters = { ...DEFAULTS, fit: 60 };
    expect(rowPasses(row({ id: "at", fit: 60 }), 0, filters, null)).toBe(true);
    expect(rowPasses(row({ id: "above", fit: 90 }), 0, filters, null)).toBe(true);
    expect(rowPasses(row({ id: "below", fit: 59 }), 0, filters, null)).toBe(false);
  });

  it("comp is a floor on lo, and 0 means no floor (ported falsy check)", () => {
    expect(rowPasses(row({ id: "no-comp", lo: null }), 0, DEFAULTS, null)).toBe(true);
    const filters = { ...DEFAULTS, comp: 150_000 };
    expect(rowPasses(row({ id: "above", lo: 180_000 }), 0, filters, null)).toBe(true);
    expect(rowPasses(row({ id: "below", lo: 100_000 }), 0, filters, null)).toBe(false);
    // A comp filter with no `lo` at all must not pass just because the
    // filter is "unstated" — ported directly from `!(j.lo && j.lo >= F.comp)`.
    expect(rowPasses(row({ id: "unstated", lo: null }), 0, filters, null)).toBe(false);
  });

  it("fresh caps days, and 0 means no cap (ported falsy check, matches the 0 comp sentinel)", () => {
    expect(rowPasses(row({ id: "old", days: 900 }), 0, DEFAULTS, null)).toBe(true);
    const filters = { ...DEFAULTS, fresh: 7 };
    expect(rowPasses(row({ id: "within", days: 3 }), 0, filters, null)).toBe(true);
    expect(rowPasses(row({ id: "at", days: 7 }), 0, filters, null)).toBe(true);
    expect(rowPasses(row({ id: "over", days: 8 }), 0, filters, null)).toBe(false);
    // A never-posted row must not pass a fresh filter just because `days` is
    // absent rather than large.
    expect(rowPasses(row({ id: "unposted", days: null }), 0, filters, null)).toBe(false);
  });

  it("hideDone hides only actioned statuses, open ones still pass", () => {
    const filters = { ...DEFAULTS, hideDone: true };
    expect(rowPasses(row({ id: "untouched" }), 0, filters, null)).toBe(true);
    expect(rowPasses(row({ id: "interested", status: "interested" }), 0, filters, null)).toBe(
      true
    );
    expect(rowPasses(row({ id: "applied", status: "applied" }), 0, filters, null)).toBe(false);
    expect(rowPasses(row({ id: "rejected", status: "rejected" }), 0, filters, null)).toBe(false);
  });

  it("bits gates on row index, and null means no active search", () => {
    const bits = new Uint8Array(1); // 8 bits, all zero
    bits[0] = 0b00000101; // rows 0 and 2 match
    expect(rowPasses(base, 0, DEFAULTS, bits)).toBe(true);
    expect(rowPasses(base, 1, DEFAULTS, bits)).toBe(false);
    expect(rowPasses(base, 2, DEFAULTS, bits)).toBe(true);
    expect(rowPasses(base, 1, DEFAULTS, null)).toBe(true);
  });

  it("is a strict AND — one failing clause fails the row regardless of the rest", () => {
    const filters = { ...DEFAULTS, live: "live" as const, fam: "product" as const };
    expect(rowPasses(row({ id: "both", live: "live", fam: "product" }), 0, filters, null)).toBe(
      true
    );
    expect(
      rowPasses(row({ id: "one-fails", live: "closed", fam: "product" }), 0, filters, null)
    ).toBe(false);
  });
});

/* ─ the regression number ───────────────────────────────────────────────── */

describe("the default-filter pass count against the real harvest", () => {
  it("passes 552 of 788 on the 2026-11-25 harvest (600 of 841 on 2026-09-15; the plan said 620 of 860)", () => {
    // The spec's own regression number was measured against the 860-row
    // harvest from before the `pnpm refresh` in this build's history. The
    // harvest has since moved to 841 rows (19 roles closed), so the count
    // that matters is whatever the CURRENT harvest actually produces, not
    // the number written down before it changed — asserting the stale
    // figure would either fail immediately or, worse, tempt fixing the test
    // to match the number instead of fixing the number to match reality.
    const raw = JSON.parse(
      readFileSync(join(process.cwd(), "database/harvest/jobs.json"), "utf8")
    ) as { jobs: JobRow[] };
    const parsers = buildFilterParsers(
      JSON.parse(readFileSync(join(process.cwd(), "database/harvest/jobs.json"), "utf8"))
        .facets as Facets
    );
    const defaults = defaultFilters(parsers);
    const passed = raw.jobs.filter((j, i) => rowPasses(j, i, defaults, null));
    expect(passed.length).toBe(552);
    expect(raw.jobs.length).toBe(788);
  });
});

describe("describeActiveFilters", () => {
  it("is empty when every filter is at its default", () => {
    expect(describeActiveFilters(DEFAULTS, DEFAULTS)).toEqual([]);
  });

  it("lists exactly the keys that differ from default, in a fixed order", () => {
    const filters: Filters = { ...DEFAULTS, fam: "product", fit: 90, hideDone: true };
    const active = describeActiveFilters(filters, DEFAULTS);
    expect(active.map((f) => f.key)).toEqual(["fam", "fit", "hideDone"]);
  });

  it("gives arch a real label, not the bare code", () => {
    const filters: Filters = { ...DEFAULTS, arch: "D" };
    const [chip] = describeActiveFilters(filters, DEFAULTS);
    expect(chip.display).toMatch(/Design engineer/);
  });

  it("formats fit/comp/fresh with their own units", () => {
    const filters: Filters = { ...DEFAULTS, fit: 90, comp: 150_000, fresh: 30 };
    const active = describeActiveFilters(filters, DEFAULTS);
    const byKey = Object.fromEntries(active.map((f) => [f.key, f.display]));
    expect(byKey.fit).toBe("≥ 90");
    expect(byKey.comp).toBe("≥ $150K");
    expect(byKey.fresh).toBe("last 30d");
  });

  it("hideDone carries no value beyond being on", () => {
    const filters: Filters = { ...DEFAULTS, hideDone: true };
    const [chip] = describeActiveFilters(filters, DEFAULTS);
    expect(chip.display).toBeNull();
  });

  it("clearing a filter back to its OWN default, not a hardcoded literal, removes exactly one chip", () => {
    // The drift this whole mechanism exists to prevent: `fit: 0` vs
    // `fit: 60` being two different ideas of "off". Clearing must use
    // `defaults[key]`, never a literal, so a single-filter clear and
    // `setFilters(null)` can never disagree about what "off" means.
    const filters: Filters = { ...DEFAULTS, fit: 90, fam: "product" };
    const cleared = { ...filters, fit: DEFAULTS.fit };
    const active = describeActiveFilters(cleared, DEFAULTS);
    expect(active.map((f) => f.key)).toEqual(["fam"]);
  });
});
