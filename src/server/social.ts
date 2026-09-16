import "server-only";

import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import type { SocialHarvest } from "@/lib/social";

const FILE = path.join(process.cwd(), "database", "harvest", "social.json");

/**
 * Same globalThis-pinned memo as harvest.ts, for the same reason: Turbopack
 * compiles server code into separate rsc/ssr/app-route layers and HMR
 * re-evaluates modules, so a module-level `let` is not one cache.
 *
 * Simpler than harvest.ts's buildId dance on purpose — `social.json` is a
 * single file with no sibling outputs to stay coherent with, so its own
 * mtime is a sufficient freshness key.
 */
const MEMO = Symbol.for("legible.social.memo");

type Memo = { mtimeMs: number; data: SocialHarvest | null };

const g = globalThis as typeof globalThis & { [MEMO]?: Memo };

function memo(): Memo {
  g[MEMO] ??= { mtimeMs: 0, data: null };
  return g[MEMO];
}

export const getSocial = cache(async (): Promise<SocialHarvest> => {
  const m = memo();
  const s = await stat(FILE);
  if (m.data && s.mtimeMs === m.mtimeMs) return m.data;
  const raw = await readFile(FILE, "utf8");
  const data = JSON.parse(raw) as SocialHarvest;
  m.data = data;
  m.mtimeMs = s.mtimeMs;
  return data;
});

/**
 * Loader assertions, same role as harvest.ts's assertIntegrity: throw in
 * development so a bad harvest is caught at `pnpm dev`, not three views
 * later. import_social.py already asserts these at write time — this is
 * the read-time check that the file it produced is still the one on disk.
 */
export const assertSocialIntegrity = cache(async (): Promise<string[]> => {
  const data = await getSocial();
  const bad: string[] = [];
  if (data.ideas.length !== data.meta.n_ideas) {
    bad.push(`meta.n_ideas ${data.meta.n_ideas} != ${data.ideas.length}`);
  }
  if (data.weeks.length !== data.meta.n_weeks) {
    bad.push(`meta.n_weeks ${data.meta.n_weeks} != ${data.weeks.length}`);
  }
  if (data.books.length !== data.book_facts.n) {
    bad.push(`book_facts.n ${data.book_facts.n} != ${data.books.length}`);
  }
  if (bad.length && process.env.NODE_ENV !== "production") {
    throw new Error(`[social] integrity: ${bad.join(" | ")}`);
  }
  return bad;
});
