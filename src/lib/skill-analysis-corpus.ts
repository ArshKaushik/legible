import type { ClusterRow, FreqRow, JdRow } from "./skill-analysis";

/**
 * Pure helpers for the Corpus, Market and Cuts views — label maps, sorting
 * and grouping, all ported from `viewCorpus`/`viewMarket`/`figDemand`
 * (`dashboard.html:3778–4018`, `3031–3062`). Separate from
 * `skill-analysis-figures.ts` because those are geometry for a chart; these
 * are display formatting and list ordering for a table and a legend.
 */

/** `viewCorpus`'s own `LBL` map (`dashboard.html:3778–3792`) — raw values to
 *  the label a reader sees. Sentence case since the 2026-11-26 unslop pass
 *  (DESIGN.md › Copy): the source wrote them lower case, so every cell and
 *  filter option in the corpus table started with a small letter. */
const LBL: Record<string, Record<string, string>> = {
  code: {
    none: "No code expected",
    "reads-code": "Reads code",
    prototypes: "Prototypes in code",
    "ships-production": "Ships production code",
  },
  live: { matched: "Live", "req-closed": "Closed", "fetch-blocked": "Unverified" },
  stage: {
    seed: "Seed",
    "series-a-b": "Series A–B",
    "series-c+": "Series C+",
    public: "Public",
    "big-tech": "Big tech",
  },
  domain: {
    "ai-native": "AI-native",
    "b2b-saas": "B2B SaaS",
    devtools: "Devtools",
    fintech: "Fintech",
    consumer: "Consumer",
    other: "Other",
  },
};

/** `lbl(field, v)` (`dashboard.html:3793`) — falls back to the raw value for
 *  anything the map does not cover, same as the source. */
export function lbl(field: keyof typeof LBL, value: string): string {
  return LBL[field]?.[value] ?? value;
}

/**
 * `money(lo, hi)` (`dashboard.html:3794–3799`) — a DIFFERENT function from
 * the job board's own `compRange` in `normalize.ts`: that one returns `null`
 * for "nothing known" (a cell the job table leaves blank) and never fires
 * on `hi`-only data (no job board row currently has one). This corpus has 4
 * of 49 rows with neither bound, which the source renders as an em dash, not
 * a blank cell — different display contract for a different table, so this
 * stays its own function rather than being unified with one that behaves
 * differently for the case that matters here.
 */
export function money(lo: number | null, hi: number | null): string {
  if (lo == null && hi == null) return "—";
  const f = (v: number) => `$${Math.round(v / 1000)}K`;
  if (lo != null && hi != null) return `${f(lo)}–${f(hi)}`;
  return f(lo ?? hi!);
}

/** `c.key.charAt(0)` / `c.key.slice(2)` (`dashboard.html:3817`, `4005`) — a
 *  cluster key is `"<letter> <name>"`; split rather than re-parsed at every
 *  call site. */
export function clusterLabel(key: string): { letter: string; name: string } {
  return { letter: key.charAt(0), name: key.slice(2) };
}

/**
 * `DATA.clusters` in the harvest is in archetype-letter order (A…F), NOT
 * pre-sorted by count — the phase spec's "sorted by n descending" is a real
 * instruction to implement, not a description of data already in that
 * order. Stable, so two equal counts keep their letter order.
 */
export function sortClustersByCount(clusters: ClusterRow[]): ClusterRow[] {
  return clusters.slice().sort((a, b) => b.n - a.n);
}

export type FreqGroup = { group: string; rows: FreqRow[] };

/**
 * `viewMarket`'s own two-level ordering (`dashboard.html:3960–3982`):
 * groups ranked by their own highest `hard_pct` (not alphabetical, not
 * group size), and within a group, rows by `hard_pct` descending then
 * `raw_pct` descending. Both sorts are stable, matching `Array.sort`'s
 * ES2019+ guarantee the source silently depends on.
 */
export function groupedFreq(freq: FreqRow[]): FreqGroup[] {
  const byGroup = new Map<string, FreqRow[]>();
  for (const r of freq) {
    const rows = byGroup.get(r.group);
    if (rows) rows.push(r);
    else byGroup.set(r.group, [r]);
  }
  const order = [...byGroup.keys()].sort((a, b) => {
    const maxA = Math.max(...byGroup.get(a)!.map((r) => r.hard_pct));
    const maxB = Math.max(...byGroup.get(b)!.map((r) => r.hard_pct));
    return maxB - maxA;
  });
  return order.map((group) => ({
    group,
    rows: byGroup
      .get(group)!
      .slice()
      .sort((a, b) => b.hard_pct - a.hard_pct || b.raw_pct - a.raw_pct),
  }));
}

/**
 * `figDemand`'s curated subset (`dashboard.html:3032–3033`). Verified against
 * the current harvest in 15e: all 7 names still exist in `DATA.freq`, so
 * none falls back to the source's own `f ? … : 0` zero-default. Kept as a
 * literal list — WHICH seven capabilities argue for the cut list is an
 * editorial choice from the analysis, not a derivable aggregate — but
 * `demandRows` looks each one up live rather than caching the percentages,
 * so a re-score moves this chart without a second hardcoded copy.
 */
export const CUT_LIST_PICK = [
  "visual & UI craft",
  "AI tools in the workflow",
  "autonomy in ambiguity",
  "code-based prototyping",
  "designing AI-facing surfaces",
  "automated testing",
  "CI/CD & deployment",
] as const;

export type DemandRow = { capability: string; hardPct: number };

export function demandRows(freq: FreqRow[]): DemandRow[] {
  return CUT_LIST_PICK.map((name) => {
    const f = freq.find((x) => x.capability === name);
    return { capability: name, hardPct: f?.hard_pct ?? 0 };
  });
}

export type JdFilters = {
  archetype: string;
  seniority: string;
  stage: string;
  domain: string;
  code: string;
  live: string;
  q: string;
};

export const EMPTY_JD_FILTERS: JdFilters = {
  archetype: "",
  seniority: "",
  stage: "",
  domain: "",
  code: "",
  live: "",
  q: "",
};

/** `redraw()`'s filter predicate (`dashboard.html:3862–3873`) — an empty
 *  filter value matches everything, same as the source's `!corpusF.x ||`. */
export function filterJds(jds: JdRow[], f: JdFilters): JdRow[] {
  const q = f.q.trim().toLowerCase();
  return jds.filter((j) => {
    const okq = !q || `${j.company} ${j.role}`.toLowerCase().includes(q);
    return (
      okq &&
      (!f.archetype || j.archetype === f.archetype) &&
      (!f.seniority || j.seniority === f.seniority) &&
      (!f.stage || j.stage === f.stage) &&
      (!f.domain || j.domain === f.domain) &&
      (!f.code || j.code === f.code) &&
      (!f.live || j.live === f.live)
    );
  });
}

/** Every distinct value a field takes across the corpus, for a filter's
 *  option list — `uniq(field)` (`dashboard.html:3830–3834`), sorted. */
export function uniqSorted<K extends keyof JdRow>(jds: JdRow[], field: K): string[] {
  return [...new Set(jds.map((j) => String(j[field])))].sort();
}

export type JdSortKey = "company" | "archetype" | "seniority" | "stage" | "domain" | "comp";
export type JdSort = { key: JdSortKey; dir: 1 | -1 };

/**
 * `redraw()`'s comparator (`dashboard.html:3874–3885`). Two things worth
 * keeping exactly: the `comp` key sorts on `comp_low` (missing treated as
 * `-1`, so unknown-comp rows sink to the bottom on a descending sort rather
 * than being scattered by string comparison of "—"), and every sort falls
 * back to `company` alphabetically as a stable tiebreak — not `Array.sort`'s
 * own stability, but an EXPLICIT one, since two rows can tie on `stage` or
 * `domain` far more often than on `company`.
 */
export function sortJds(jds: JdRow[], sort: JdSort): JdRow[] {
  const value = (j: JdRow): string | number => {
    if (sort.key === "comp") return j.comp_low ?? -1;
    return j[sort.key];
  };
  return jds.slice().sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    if (va < vb) return -sort.dir;
    if (va > vb) return sort.dir;
    return a.company.localeCompare(b.company);
  });
}
