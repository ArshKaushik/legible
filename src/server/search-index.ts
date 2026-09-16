import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { HARVEST_DIR } from "@/lib/db/paths";
import type { JobRow, Meta } from "@/lib/job";

/**
 * The server half of free-text search: a prebuilt lowercased haystack and a
 * bitset over row INDEX, cached at 200 queries. The master plan measured why
 * this exists rather than a client-side index — a substring scan of the
 * whole 4.6MB corpus is ~1ms, prebuilding the haystack is ~9ms once, and a
 * client-side index would cost 272KB gzip (5x the entire slim row payload)
 * while still not reproducing `indexOf` semantics exactly (`"esign syst"`,
 * `"$220"` both have to match).
 *
 * Reads `database/harvest/` directly with `node:fs` rather than importing
 * `@/server/harvest` — deliberately, mirroring `src/lib/db/changes.ts`'s own
 * `defaultJobLookup()`. `@/server/harvest` opens with `import "server-only"`,
 * whose actual runtime behaviour (confirmed by trying it) is an
 * UNCONDITIONAL throw — the module has no server/client branch at all; the
 * safety comes entirely from Next's bundler swapping it for a no-op in
 * server bundles, which does not exist when this file runs under plain
 * `vitest`. Importing it would make this module untestable outside a
 * running Next process, for a guard this file does not need: it is only
 * ever reached from an API Route Handler, which is server-only by Next's
 * own routing convention regardless.
 *
 * `globalThis`-pinned, same reasoning as the db lock and the state memo:
 * `next dev` gives you more than one instance of a module (Turbopack's
 * rsc/ssr/app-route layers, plus HMR re-evaluation), so a module-level `let`
 * would silently become several independent, incomplete haystacks.
 */

const STATE_KEY = Symbol.for("legible.search.state");
const LRU_LIMIT = 200;

type IndexState = {
  buildId: string | null;
  hay: string[] | null;
  lru: Map<string, string>; // insertion order = recency
};

function state(): IndexState {
  const g = globalThis as unknown as Record<symbol, IndexState | undefined>;
  let s = g[STATE_KEY];
  if (!s) {
    s = { buildId: null, hay: null, lru: new Map() };
    g[STATE_KEY] = s;
  }
  return s;
}

async function readJson<T>(dir: string, file: string): Promise<T> {
  const raw = await readFile(join(dir, file), "utf8");
  return JSON.parse(raw) as T;
}

/**
 * Built once per harvest build, ~9ms for the full corpus. Row `i`
 * (`import_harvest.py` assigns it AFTER the fit sort) equals the row's
 * index in this array, which is also `getJobs()`'s array order and the
 * client's row order — so the haystack, the bitset, and the table are all
 * indexed identically without either side re-sorting to line them up.
 *
 * Keyed on `meta.json`'s `buildId`, never on presence alone: without this, a
 * `pnpm refresh` that changes row order or count would leave a stale
 * haystack silently answering queries against the PREVIOUS harvest — the
 * exact class of bug `@/server/harvest`'s own memo already guards against,
 * reproduced here because this module cannot import that one.
 */
async function haystack(dir: string): Promise<string[]> {
  const s = state();
  const meta = await readJson<Meta>(dir, "meta.json");

  if (s.hay && s.buildId === meta.buildId) return s.hay;

  const [jobsFile, desc] = await Promise.all([
    readJson<{ jobs: JobRow[] }>(dir, "jobs.json"),
    readJson<Record<string, string>>(dir, "descriptions.json"),
  ]);

  const hay = jobsFile.jobs.map((j) =>
    `${j.co} ${j.t} ${j.loc ?? ""} ${desc[j.id] ?? ""}`.toLowerCase()
  );

  s.hay = hay;
  s.buildId = meta.buildId;
  s.lru.clear(); // a stale bitset from the old buildId is worse than a cache miss
  return hay;
}

function cacheGet(key: string): string | undefined {
  const { lru } = state();
  const hit = lru.get(key);
  if (hit !== undefined) {
    // Bump recency: delete + reinsert moves it to the end of iteration order.
    lru.delete(key);
    lru.set(key, hit);
  }
  return hit;
}

function cacheSet(key: string, value: string): void {
  const { lru } = state();
  lru.delete(key);
  lru.set(key, value);
  if (lru.size > LRU_LIMIT) {
    const oldest = lru.keys().next().value;
    if (oldest !== undefined) lru.delete(oldest);
  }
}

/**
 * `dir` defaults to the real `database/harvest/`, and is overridable purely
 * so tests can point at a tmpdir fixture instead — in particular for the
 * buildId-invalidation test, which needs to change `meta.json` and must
 * never do that to the real file the whole app's predev gate reads.
 *
 * `q` -> a base64-encoded bitset over row index, one bit per row in harvest
 * order. `bits[i >> 3] & (1 << (i & 7))` is set exactly when row `i`'s
 * haystack entry contains `q` (already lowercased by the caller).
 *
 * Constant size regardless of hit count — 841 rows is 106 bytes, ~144 base64
 * characters, whether the query matches 3 rows or 800.
 */
export async function searchBits(q: string, dir: string = HARVEST_DIR): Promise<string> {
  // `haystack()` MUST run before the query-level cache is consulted, not
  // after: it is what checks `meta.json`'s buildId and clears `lru` on a
  // refresh. Checking `cacheGet` first would return a stale bitset for any
  // query that happened to already be cached under the OLD build, without
  // ever reaching the freshness check that exists to catch exactly that —
  // found by the buildId-invalidation test failing on this exact case.
  const hay = await haystack(dir);
  const cached = cacheGet(q);
  if (cached !== undefined) return cached;

  const bits = new Uint8Array((hay.length + 7) >> 3);
  for (let i = 0; i < hay.length; i++) {
    if (hay[i].includes(q)) bits[i >> 3] |= 1 << (i & 7);
  }
  const encoded = Buffer.from(bits).toString("base64");
  cacheSet(q, encoded);
  return encoded;
}

/** The row count the bitset spans — the harvest's own row count, not the match count. */
export async function corpusSize(dir: string = HARVEST_DIR): Promise<number> {
  return (await haystack(dir)).length;
}

/** How many rows a bitset has flagged. Used by the route handler and tests. */
export function popcount(base64: string): number {
  const bytes = Buffer.from(base64, "base64");
  let n = 0;
  for (const byte of bytes) {
    let b = byte;
    while (b) {
      n += b & 1;
      b >>= 1;
    }
  }
  return n;
}

/** Test-only: drop the cached haystack and LRU so a test can start clean. */
export function resetSearchIndex(): void {
  const g = globalThis as unknown as Record<symbol, unknown>;
  delete g[STATE_KEY];
}
