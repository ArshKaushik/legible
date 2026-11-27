/**
 * Worst-case data for the break-ui stress pass (installed `break-ui` skill).
 *
 * DEV ONLY. Pages read `?data=` and swap their data through these functions
 * at the same boundary the real harvest enters, so components are tested
 * exactly as they run. Production ignores the parameter (`dataMode`).
 *
 * Values are plausible, never random: the longest title, location and
 * comp, and the oldest posting, are real rows from the harvest; the rest are
 * realistic patterns a refresh could bring (a one-letter company like X, an
 * accented European company, identical company+title pairs, missing
 * fields). The failures are spread across the first rows, since those are
 * what is on screen.
 */

import type { JobRow } from "../job";
import type { OverviewInputs } from "../overview";

export const DATA_MODES = ["demo", "worst", "empty", "one", "huge"] as const;
export type DataMode = (typeof DATA_MODES)[number];

/** The mode for this request: always "demo" outside development. */
export function dataMode(raw: string | string[] | undefined): DataMode {
  if (process.env.NODE_ENV !== "development") return "demo";
  const v = Array.isArray(raw) ? raw[0] : raw;
  return (DATA_MODES as readonly string[]).includes(v ?? "") ? (v as DataMode) : "demo";
}

type Patch = Partial<JobRow>;

/** One patch per on-screen row, each carrying different failures. */
function worstPatches(real: JobRow[]): Patch[] {
  const longest = (k: "t" | "loc") =>
    [...real].sort((a, b) => (b[k]?.length ?? 0) - (a[k]?.length ?? 0))[0]?.[k] ?? "";
  const oldest = [...real].sort((a, b) => (b.days ?? 0) - (a.days ?? 0))[0];
  return [
    // the longest real title and location, a long real-world company name
    { co: "Boston Consulting Group Digital Ventures", t: longest("t"), loc: longest("loc"), workplace: "hybrid" },
    // a one-letter company and a one-word title
    { co: "X", t: "Designer", loc: "Palo Alto, CA", sen: "staff", yoe: 10 },
    // accents, an inclusive French title, & in the name
    { co: "Société Générale Corporate & Investment Banking", t: "Concepteur·rice UX/UI Senior (H/F)", loc: "Paris, Île-de-France", workplace: "onsite" },
    // the comp ceiling in the harvest, many years asked
    { co: "Anduril Industries", t: "Principal Product Designer, Mission Autonomy", lo: 450000, hi: 900000, yoe: 15, sen: "staff" },
    // every optional field missing
    { co: "Stealth Startup", t: "Founding Product Designer", loc: null, workplace: null, lo: null, hi: null, sen: "unspecified", yoe: null, days: null, stale: null },
    // the oldest real posting, closed
    { co: oldest?.co, t: oldest?.t, days: oldest?.days, stale: "very-stale", live: "closed" },
    // markup and symbols that must render literally
    { co: "AT&T", t: "Product Designer <AI/ML> — Agents & Copilots | Remote-first", loc: "Remote", workplace: "remote" },
    // identical company + title, distinguished only by location
    { co: "Perplexity", t: "Lead Product Designer, Mobile", loc: "San Francisco, CA", workplace: "hybrid" },
    { co: "Perplexity", t: "Lead Product Designer, Mobile", loc: "New York, NY", workplace: "hybrid" },
    // live status unknown, a German compound in the title
    { co: "Deutsche Telekom", t: "Senior UX-Designerin Barrierefreiheitsanforderungen", loc: "Bonn, Germany", live: "unverified", spons: "explicit-no" },
    // one-day-old posting with a deadline, exactly 1 year asked
    { co: "Linear", t: "Product Designer", days: 1, stale: "fresh", dl: "2026-12-01", dlk: "stated", yoe: 1 },
    // fit exactly at the default cut
    { co: "Notion", t: "Product Designer, Enterprise", fit: 60, pri: 5 },
  ];
}

export function jobsFor(mode: DataMode, real: JobRow[]): JobRow[] {
  switch (mode) {
    case "demo":
      return real;
    case "empty":
      return [];
    case "one":
      return real.slice(0, 1);
    case "huge": {
      // 2,000 rows: the realistic upper bound if harvests keep growing, and a
      // check that the table stays virtualised. Ids stay unique and stable.
      const out: JobRow[] = [];
      for (let k = 0; out.length < 2000; k++) {
        for (const r of real) {
          if (out.length >= 2000) break;
          out.push(k === 0 ? r : { ...r, id: `${r.id}~${k}` });
        }
      }
      return out.map((r, i) => ({ ...r, i }));
    }
    case "worst": {
      const patches = worstPatches(real);
      return real.map((r, i) => (i < patches.length ? { ...r, ...patches[i] } : r));
    }
  }
}

/** Home's inputs under each mode. Same boundary: the gathered inputs. */
export function overviewInputsFor(mode: DataMode, x: OverviewInputs): OverviewInputs {
  if (mode === "demo") return x;
  if (mode === "empty") {
    return {
      ...x,
      jobs: [],
      meta: null,
      refresh: { state: "idle" },
      state: { ...x.state, jobs: {}, moves: {}, checks: {}, weeks: {}, posted: {}, chapters: {} },
      pending: { kind: "clear" },
      queue: [],
      months: [],
      weeks: [],
      ideas: [],
      books: [],
      newgrad: [],
      funded: [],
      companies: 0,
    };
  }
  const jobs = jobsFor(mode === "one" ? "one" : mode === "huge" ? "huge" : "worst", x.jobs);
  if (mode === "one") {
    // Every count at exactly 1, to catch "1 roles", "1 moves are", …
    const id = jobs[0]?.id ?? "x";
    return {
      ...x,
      jobs,
      pending: { kind: "open", count: 1 },
      state: { ...x.state, jobs: { [id]: { status: "applied" } } },
      queue: x.queue.slice(0, 1),
      newgrad: x.newgrad.filter((g) => g.may2027_eligible).slice(0, 1),
      funded: x.funded.filter((f) => f.has_design_role).slice(0, 1),
      companies: 1,
    };
  }
  // worst / huge: long names, a long failure message, many tracked statuses
  const tracked = Object.fromEntries(
    jobs.slice(0, 40).map((j, i) => [
      j.id,
      { status: (["save-later", "interested", "reach-out", "applied", "screening", "onsite", "offer", "rejected", "dropped"] as const)[i % 9] },
    ])
  );
  return {
    ...x,
    jobs,
    refresh: {
      state: "failed",
      finishedAt: null,
      error:
        "greenhouse_v2.py failed: HTTPSConnectionPool(host='boards-api.greenhouse.io', port=443): Read timed out. (read timeout=25)",
      restored: true,
    },
    pending: { kind: "open", count: 1284 },
    state: { ...x.state, jobs: tracked },
    newgrad: x.newgrad.map((g, i) =>
      i < 3 ? { ...g, company: i === 0 ? "Société Générale Corporate & Investment Banking" : g.company, may2027_eligible: true } : g
    ),
    companies: 12840,
  };
}
