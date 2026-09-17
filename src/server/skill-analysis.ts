import "server-only";

import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { quadCounts } from "@/lib/skill-analysis-dates";
import { axisSplit, recomputedLegibilityShare } from "@/lib/skill-analysis-figures";
import type {
  Elicitation,
  Move,
  MovedScore,
  SkillAnalysis,
} from "@/lib/skill-analysis";

const HARVEST = path.join(process.cwd(), "database", "harvest", "skill-analysis.json");
const CONTENT = path.join(process.cwd(), "database", "content", "skill-analysis");

/**
 * Same globalThis-pinned memo as `harvest.ts` and `social.ts`, for the same
 * reason: Turbopack compiles server code into separate rsc/ssr/app-route
 * layers and HMR re-evaluates modules, so a module-level `let` is not one
 * cache.
 *
 * Keyed on each file's own mtime rather than a shared buildId. The jobs
 * harvest needs a buildId because it writes several files that must stay
 * coherent with each other; these are independent files produced by a
 * ONE-TIME extraction that is not part of `pnpm refresh`, so per-file
 * freshness is both sufficient and simpler.
 */
const MEMO = Symbol.for("legible.skillAnalysis.memo");

type Entry = { mtimeMs: number; value: unknown };
type Memo = { files: Map<string, Entry> };

const g = globalThis as typeof globalThis & { [MEMO]?: Memo };

function memo(): Memo {
  g[MEMO] ??= { files: new Map() };
  return g[MEMO];
}

async function load<T>(file: string, parse: (raw: string) => T): Promise<T> {
  const m = memo();
  const s = await stat(file);
  const hit = m.files.get(file);
  if (hit && hit.mtimeMs === s.mtimeMs) return hit.value as T;
  const value = parse(await readFile(file, "utf8"));
  m.files.set(file, { mtimeMs: s.mtimeMs, value });
  return value;
}

const json = <T>(file: string) => load<T>(file, (raw) => JSON.parse(raw) as T);

export const getSkillAnalysis = cache(
  async (): Promise<SkillAnalysis> => json<SkillAnalysis>(HARVEST)
);

export const getMoves = cache(
  async (): Promise<Move[]> => json<Move[]>(path.join(CONTENT, "moves.json"))
);

export const getElicitation = cache(
  async (): Promise<Elicitation> => json<Elicitation>(path.join(CONTENT, "elicitation.json"))
);

export const getMovedScores = cache(
  async (): Promise<MovedScore[]> => json<MovedScore[]>(path.join(CONTENT, "moved-scores.json"))
);

/** The six archetype sections, keyed by slug (`A-product-designer-no-code`, …). */
export const getCategories = cache(
  async (): Promise<Record<string, string>> =>
    json<Record<string, string>>(path.join(CONTENT, "categories.json"))
);

/**
 * One hand-authored prose fragment, by its kebab-cased name (`gap-method`,
 * `pareto-verdict`, …) — finished HTML from a converter that no longer
 * exists, which is why it lives in git-tracked `content/` rather than the
 * disposable `harvest/`.
 */
export const getProse = cache(
  async (name: string): Promise<string> => load(path.join(CONTENT, `${name}.html`), (raw) => raw)
);

/**
 * Loader assertions, same role as `harvest.ts`'s and `social.ts`'s: throw in
 * development so a bad extraction is caught at `pnpm dev` rather than three
 * views later. The extraction script asserts these at write time; this is the
 * read-time check that the file it produced is still the one on disk.
 */
export const assertSkillAnalysisIntegrity = cache(async (): Promise<string[]> => {
  const [data, moves, moved, elicitation] = await Promise.all([
    getSkillAnalysis(),
    getMoves(),
    getMovedScores(),
    getElicitation(),
  ]);
  const bad: string[] = [];

  if (data.pareto.length !== data.scatter.filter((p) => p.axis !== "none").length) {
    bad.push(
      `pareto carries ${data.pareto.length} gaps but scatter has ` +
        `${data.scatter.filter((p) => p.axis !== "none").length} with a binding axis`
    );
  }
  if (data.meta.pareto_boundary_index >= data.pareto.length) {
    bad.push(
      `pareto_boundary_index ${data.meta.pareto_boundary_index} is outside ` +
        `${data.pareto.length} rows`
    );
  }
  if (data.meta.legibility_share + data.meta.capability_share !== 100) {
    bad.push(
      `legibility_share + capability_share = ` +
        `${data.meta.legibility_share + data.meta.capability_share}, not 100`
    );
  }
  // Every move id the queue names must exist in the prose, and vice versa —
  // `state.moves` keys on these, so a mismatch means a checkbox with no card
  // or a card with no checkbox.
  const queueIds = new Set(data.queue.map((q) => q.id));
  const moveIds = new Set(moves.map((m) => m.id));
  const onlyQueue = [...queueIds].filter((id) => !moveIds.has(id));
  const onlyMoves = [...moveIds].filter((id) => !queueIds.has(id));
  if (onlyQueue.length || onlyMoves.length) {
    bad.push(`move ids disagree — queue-only ${onlyQueue}, moves-only ${onlyMoves}`);
  }
  const badKey = data.months.filter((m) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(m.key));
  if (badKey.length) {
    bad.push(`month keys not YYYY-MM: ${badKey.map((m) => m.key).join(", ")}`);
  }
  // The precomputed layout must exist before it can be checked. Without this
  // first pass the guard below is blind to a MISSING coordinate: `Math.abs(
  // undefined - cap)` is NaN and `NaN >= 0.5` is false, so a point with no
  // `x`/`y` passed silently and simply vanished from the scatter — found in
  // 15c by deleting one and watching the page still render 200.
  const unplaced = data.scatter.filter(
    (p) => !Number.isFinite(p.x) || !Number.isFinite(p.y)
  );
  if (unplaced.length) {
    bad.push(
      `${unplaced.length} scatter point(s) carry no precomputed x/y: ` +
        unplaced.map((p) => p.capability).join(", ")
    );
  }
  // A jittered point crossing the threshold would silently move a capability
  // into the wrong quadrant — the one thing the precomputed layout must never do.
  const crossed = data.scatter.filter(
    (p) => Math.abs(p.x - p.cap) >= 0.5 || Math.abs(p.y - p.leg) >= 0.5
  );
  if (crossed.length) {
    bad.push(`${crossed.length} scatter point(s) jittered past their own cell`);
  }

  /* ─ the prototype's own `selfCheck` (`dashboard.html:2699–2765`) ────────
     Adopted wholesale in 15c, because this is the sub-phase that rewires
     `figSplit`'s and `figTwoByTwo`'s frozen literals to live aggregates.
     Deriving a number is only an improvement if the derivation is checked;
     otherwise it just moves where the wrong answer comes from. Each
     tolerance below is the source's own, not a guessed one. */

  const massSum = data.pareto.reduce((s, p) => s + p.mass, 0);
  if (Math.abs(massSum - data.meta.total_gap_mass) > 0.005) {
    bad.push(
      `pareto masses sum to ${massSum.toFixed(3)} but meta.total_gap_mass is ` +
        `${data.meta.total_gap_mass}`
    );
  }

  // `share` and `cum` are each rounded to one decimal in the source data, so
  // these are checked to the source's 0.12-point tolerance rather than for
  // equality. The Pareto chart plots `share` in place of `mass` to stay on
  // one axis (the top-level plan's no-dual-axis rule), which is only lossless
  // because this holds.
  let run = 0;
  for (const [i, g] of data.pareto.entries()) {
    run += g.mass;
    if (Math.abs((100 * run) / massSum - g.cum) > 0.12) {
      bad.push(`pareto #${i + 1} ${g.capability}: cum ${g.cum} disagrees with the running total`);
    }
    if (Math.abs((100 * g.mass) / massSum - g.share) > 0.12) {
      bad.push(`pareto #${i + 1} ${g.capability}: share ${g.share} disagrees with mass/total`);
    }
  }

  // The 80% guide line and its boundary marker are both drawn from this
  // index, so "is it really the first gap at or past 80%" is a question about
  // the chart, not just the data.
  const bi = data.meta.pareto_boundary_index;
  if (!(bi > 0 && bi < data.pareto.length && data.pareto[bi].cum >= 80 && data.pareto[bi - 1].cum < 80)) {
    bad.push(`pareto_boundary_index ${bi} is not the first gap at or past 80% cumulative`);
  }

  // Every pareto row must be the same gap the scatter carries — same mass,
  // same binding axis. The two are plotted as separate charts on one page; a
  // disagreement would render as two pictures quietly contradicting each other.
  const scatterBy = new Map(data.scatter.map((p) => [p.capability, p]));
  for (const g of data.pareto) {
    const hit = scatterBy.get(g.capability);
    if (!hit) bad.push(`pareto gap "${g.capability}" is absent from the scatter`);
    else if (Math.abs(hit.mass - g.mass) > 0.001 || hit.axis !== g.axis) {
      bad.push(`"${g.capability}" disagrees between scatter and pareto`);
    }
  }

  const recomputed = recomputedLegibilityShare(data.scatter);
  if (recomputed == null || Math.abs(recomputed - data.meta.legibility_share) > 1) {
    bad.push(
      `legibility share recomputes to ${recomputed?.toFixed(1) ?? "nothing"} but meta says ` +
        `${data.meta.legibility_share}`
    );
  }

  // `figTwoByTwo`'s rewired count and the scatter's four quadrant labels all
  // come from `quadCounts`; if the quadrants do not partition every point,
  // some capability is being counted twice or not at all.
  const q = quadCounts(data.scatter, data.meta.thresh);
  if (q.total !== data.scatter.length) {
    bad.push(`quadrant counts sum to ${q.total}, not ${data.scatter.length}`);
  }
  // `figSplit` draws one square per pareto row, split by axis.
  const split = axisSplit(data.pareto);
  if (split.legibility + split.capability !== data.pareto.length) {
    bad.push(
      `axis split covers ${split.legibility + split.capability} gaps, not ${data.pareto.length}`
    );
  }

  /* ─ the two content files 15d's views read ──────────────────────────────
     Neither was checked before. `moved-scores.json` is the whole of the
     Elicitation view's chart, and an empty or malformed array renders as an
     empty figure with no error at all — the same silent-blank failure the
     missing scatter coordinates produced. */
  if (moved.length === 0) {
    bad.push("moved-scores.json is empty — figMoved would render nothing");
  }
  for (const m of moved) {
    if (!Number.isFinite(m.was) || !Number.isFinite(m.now)) {
      bad.push(`moved score "${m.capability}" has a non-numeric was/now`);
    } else if (m.was < 0 || m.was > 4 || m.now < 0 || m.now > 4) {
      // The scoring rubric is 0–4; anything outside it would plot off the axis.
      bad.push(`moved score "${m.capability}" is outside the 0–4 rubric (${m.was} → ${m.now})`);
    }
  }
  if (elicitation.sections.length === 0) {
    bad.push("elicitation.json carries no sections");
  }
  for (const section of elicitation.sections) {
    for (const block of section.blocks) {
      // `headingHtml` is what the view renders; a block missing it would
      // render an empty heading above real prose.
      if (!block.headingHtml?.trim()) {
        bad.push(`elicitation block "${block.heading}" has no headingHtml`);
      }
      if (!block.html?.trim()) {
        bad.push(`elicitation block "${block.heading}" has no body html`);
      }
    }
  }

  if (bad.length && process.env.NODE_ENV !== "production") {
    throw new Error(`[skill-analysis] integrity: ${bad.join(" | ")}`);
  }
  return bad;
});
