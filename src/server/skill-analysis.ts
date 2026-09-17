import "server-only";

import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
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
  const [data, moves] = await Promise.all([getSkillAnalysis(), getMoves()]);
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
  // A jittered point crossing the threshold would silently move a capability
  // into the wrong quadrant — the one thing the precomputed layout must never do.
  const crossed = data.scatter.filter(
    (p) => Math.abs(p.x - p.cap) >= 0.5 || Math.abs(p.y - p.leg) >= 0.5
  );
  if (crossed.length) {
    bad.push(`${crossed.length} scatter point(s) jittered past their own cell`);
  }

  if (bad.length && process.env.NODE_ENV !== "production") {
    throw new Error(`[skill-analysis] integrity: ${bad.join(" | ")}`);
  }
  return bad;
});
