import "server-only";

import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import type {
  Company,
  Facets,
  Funded,
  JobRow,
  Meta,
  NewGrad,
} from "@/lib/job";

const DIR = path.join(process.cwd(), "database", "harvest");

/**
 * Two layers of caching, and both are needed.
 *
 *  - The globalThis memo is PROCESS-scoped. It is pinned to globalThis under
 *    a Symbol.for() key rather than living at module scope, because
 *    `next dev` gives you more than one instance of a module: Turbopack
 *    compiles server code into separate rsc / ssr / app-route layers, and
 *    HMR re-evaluates modules on edit. A module-level `let` would silently
 *    become several independent caches.
 *  - React cache() is REQUEST-scoped, and dedupes the four or five calls a
 *    single render makes.
 *
 * Keyed on meta.json's buildId, never on per-file mtime: import_harvest.py
 * writes meta.json last, so keying on it means a half-flushed harvest can
 * never hand out jobs from build N alongside descriptions from build N+1.
 */
const MEMO = Symbol.for("legible.harvest.memo");

type Memo = {
  buildId: string | null;
  metaMtimeMs: number;
  files: Map<string, unknown>;
};

const g = globalThis as typeof globalThis & { [MEMO]?: Memo };

function memo(): Memo {
  g[MEMO] ??= { buildId: null, metaMtimeMs: 0, files: new Map() };
  return g[MEMO];
}

async function readJson<T>(name: string): Promise<T> {
  const raw = await readFile(path.join(DIR, name), "utf8");
  return JSON.parse(raw) as T;
}

/** Cheap freshness probe: one stat of meta.json, ~microseconds. */
async function currentBuildId(): Promise<{ buildId: string; mtimeMs: number }> {
  const m = memo();
  const s = await stat(path.join(DIR, "meta.json"));
  if (m.buildId && s.mtimeMs === m.metaMtimeMs) {
    return { buildId: m.buildId, mtimeMs: s.mtimeMs };
  }
  const meta = await readJson<Meta>("meta.json");
  if (meta.buildId !== m.buildId) {
    m.files.clear();
    m.files.set("meta.json", meta);
  }
  m.buildId = meta.buildId;
  m.metaMtimeMs = s.mtimeMs;
  return { buildId: meta.buildId, mtimeMs: s.mtimeMs };
}

async function load<T>(name: string): Promise<T> {
  await currentBuildId();
  const m = memo();
  if (m.files.has(name)) return m.files.get(name) as T;
  try {
    const parsed = await readJson<T>(name);
    m.files.set(name, parsed);
    return parsed;
  } catch (err) {
    // A mid-write read is the one transient case worth retrying: Python does
    // tmp + os.replace, so the window is tiny but not zero.
    await new Promise((r) => setTimeout(r, 50));
    const parsed = await readJson<T>(name);
    m.files.set(name, parsed);
    void err;
    return parsed;
  }
}

export const getMeta = cache(async (): Promise<Meta> => {
  await currentBuildId();
  return load<Meta>("meta.json");
});

export const getBuildId = cache(async (): Promise<string> => {
  const { buildId } = await currentBuildId();
  return buildId;
});

const getJobsFile = cache(async () =>
  load<{ jobs: JobRow[]; facets: Facets }>("jobs.json")
);

export const getJobs = cache(async (): Promise<JobRow[]> => {
  const { jobs } = await getJobsFile();
  return jobs;
});

export const getFacets = cache(async (): Promise<Facets> => {
  const { facets } = await getJobsFile();
  return facets;
});

export const getJobIndex = cache(async (): Promise<ReadonlyMap<string, JobRow>> => {
  const jobs = await getJobs();
  return new Map(jobs.map((j) => [j.id, j]));
});

export const getCompanies = cache(async (): Promise<Company[]> =>
  load<Company[]>("companies.json")
);

export const getFunded = cache(async (): Promise<Funded[]> =>
  load<Funded[]>("funded.json")
);

export const getNewGrad = cache(async (): Promise<NewGrad[]> =>
  load<NewGrad[]>("newgrad.json")
);

export const getOldKeys = cache(async (): Promise<Record<string, string[]>> =>
  load<Record<string, string[]>>("oldkeys.json")
);

const getDescriptions = cache(async (): Promise<Record<string, string>> =>
  load<Record<string, string>>("descriptions.json")
);

export async function getDescription(id: string): Promise<string | null> {
  const all = await getDescriptions();
  return all[id] ?? null;
}

/**
 * Loader assertions, promoted from jobs.html's selfCheck() which only ran in
 * the console. These throw in development so a bad import is caught at
 * `npm run dev` rather than three views later.
 */
export const assertIntegrity = cache(async (): Promise<string[]> => {
  const [jobs, meta] = await Promise.all([getJobs(), getMeta()]);
  const bad: string[] = [];
  if (jobs.length !== meta.n_jobs) bad.push(`n_jobs ${meta.n_jobs} != ${jobs.length}`);
  const live = jobs.filter((j) => j.live === "live").length;
  if (live !== meta.n_live) bad.push(`n_live ${meta.n_live} != ${live}`);
  const p1 = jobs.filter((j) => j.pri === 1).length;
  if (p1 !== meta.n_p1) bad.push(`n_p1 ${meta.n_p1} != ${p1}`);
  const ids = new Set(jobs.map((j) => j.id));
  if (ids.size !== jobs.length) {
    bad.push(`stable ids not unique: ${ids.size} of ${jobs.length}`);
  }
  const misIndexed = jobs.findIndex((j, n) => j.i !== n);
  if (misIndexed !== -1) bad.push(`row .i does not match position at ${misIndexed}`);
  if (bad.length && process.env.NODE_ENV !== "production") {
    throw new Error(`[harvest] integrity: ${bad.join(" | ")}`);
  }
  return bad;
});
