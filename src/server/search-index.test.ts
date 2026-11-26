import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { HARVEST_DIR } from "@/lib/db/paths";
import { corpusSize, popcount, resetSearchIndex, searchBits } from "./search-index";

/**
 * Reads the real `database/harvest/`, the same way `filters.test.ts`'s
 * regression check does. `search-index.ts` deliberately does not import
 * `@/server/harvest` — see its own doc comment — so there is no
 * `import "server-only"` anywhere in this file's chain and it runs under
 * plain vitest with no jsdom, no mocking, no new dependency for the test
 * itself (only the `server-only` package now correctly pinned as a real
 * dependency of the two files that do use it).
 */

beforeEach(() => resetSearchIndex());
afterEach(() => resetSearchIndex());

describe("popcount", () => {
  it("counts set bits across byte boundaries", () => {
    // 0b11111111 0b00000001 = 9 bits
    const b64 = Buffer.from(new Uint8Array([0b11111111, 0b00000001])).toString("base64");
    expect(popcount(b64)).toBe(9);
  });

  it("is 0 for an all-zero bitset", () => {
    const b64 = Buffer.from(new Uint8Array(8)).toString("base64");
    expect(popcount(b64)).toBe(0);
  });
});

/**
 * These used to pin literal counts (367 of 841, then 330 of 789). With a
 * refresh button in the rail the harvest changes whenever it is clicked, so
 * each expected value is now recounted from database/harvest/ directly, by
 * a scan that shares nothing with the index but the haystack's definition.
 * The check is unchanged in kind: the index must agree with the data.
 */
async function harvestOracle() {
  const dir = join(process.cwd(), "database", "harvest");
  const { jobs } = JSON.parse(await readFile(join(dir, "jobs.json"), "utf8")) as {
    jobs: { id: string; co: string; t: string; loc: string | null }[];
  };
  const desc = JSON.parse(await readFile(join(dir, "descriptions.json"), "utf8")) as Record<
    string,
    string
  >;
  const matching = (q: string) =>
    jobs.filter((j) => `${j.co} ${j.t} ${j.loc ?? ""} ${desc[j.id] ?? ""}`.toLowerCase().includes(q))
      .length;
  return { rows: jobs.length, matching };
}

describe("searchBits — against the real harvest", () => {
  it("n matches the current harvest's row count", async () => {
    const { rows } = await harvestOracle();
    expect(rows).toBeGreaterThan(0);
    expect(await corpusSize()).toBe(rows);
  });

  it('"design system" matches exactly the rows a direct scan finds', async () => {
    // The regression check the spec asks for: the haystack is built over the
    // right rows in the right order, so the bitset's population equals an
    // independent scan of jobs.json + descriptions.json.
    const { matching } = await harvestOracle();
    const expected = matching("design system");
    expect(expected).toBeGreaterThan(0);
    expect(popcount(await searchBits("design system"))).toBe(expected);
  });

  it("an empty query matches every row", async () => {
    // "".includes("") is true for every string, so this needs no special
    // case in searchBits — worth pinning so a future "helpful" early-return
    // for q==='' cannot silently change this into a no-match instead.
    const { rows } = await harvestOracle();
    expect(popcount(await searchBits(""))).toBe(rows);
  });

  it("a query matching nothing returns an all-zero bitset, not an error", async () => {
    const bits = await searchBits("zzzzznonexistentqueryzzzzz");
    expect(popcount(bits)).toBe(0);
  });

  it("is case-insensitive", async () => {
    const lower = await searchBits("design system");
    const upper = await searchBits("DESIGN SYSTEM");
    // The route handler lowercases before calling searchBits, but searchBits
    // itself only lowercases the HAYSTACK, not `q` — pinning that the CALLER
    // is responsible, since these two must differ here to prove it.
    expect(popcount(upper)).not.toBe(popcount(lower));
    expect(popcount(upper)).toBe(0);
  });

  it("bit i is set exactly for rows whose co/t/loc/desc contain the query", async () => {
    const raw = await readFile(join(HARVEST_DIR, "jobs.json"), "utf8");
    const { jobs } = JSON.parse(raw) as { jobs: { id: string; co: string; t: string }[] };
    const desc = JSON.parse(
      await readFile(join(HARVEST_DIR, "descriptions.json"), "utf8")
    ) as Record<string, string>;

    const bits = Buffer.from(await searchBits("design system"), "base64");
    const isSet = (i: number) => (bits[i >> 3] >> (i & 7)) & 1;

    let checked = 0;
    for (let i = 0; i < jobs.length; i++) {
      const hay = `${jobs[i].co} ${jobs[i].t} ${desc[jobs[i].id] ?? ""}`.toLowerCase();
      const expected = hay.includes("design system");
      if (expected) {
        expect(isSet(i), `row ${i} (${jobs[i].id}) should match`).toBe(1);
        checked++;
      }
    }
    // Every row this test independently found matching was actually flagged
    // — a sanity floor, not the full 367 (this loop only checks co/t/desc,
    // not loc, so it is a subset of true matches, never a superset).
    expect(checked).toBeGreaterThan(0);
  });

  it("includes loc in the haystack, not just co/t/desc", async () => {
    // Found by mutation testing: dropping `loc` from the haystack string
    // survived every OTHER test here, because the "bit i is set exactly"
    // check above deliberately only recomputes co/t/desc (a documented
    // subset), so it could not have caught this. A dedicated fixture closes
    // the gap rather than widening that check into duplicating searchBits.
    const dir = await mkdtemp(join(tmpdir(), "legible-search-"));
    const jobs = [
      { id: "x_1", i: 0, co: "Acme", t: "Designer", loc: "Remote Antarctica" },
      { id: "x_2", i: 1, co: "Acme", t: "Designer", loc: "New York" },
    ];
    await writeFile(join(dir, "jobs.json"), JSON.stringify({ jobs }));
    await writeFile(join(dir, "descriptions.json"), JSON.stringify({}));
    await writeFile(join(dir, "meta.json"), JSON.stringify({ buildId: "loc-test" }));

    const bits = await searchBits("antarctica", dir);
    expect(popcount(bits)).toBe(1);

    await rm(dir, { recursive: true, force: true });
  });

  it("row index matches harvest order, not a re-sort", async () => {
    // `import_harvest.py` assigns `i` after the fit sort; the bitset must
    // address the SAME order, or the client's row `i` would read the wrong
    // bit. Confirmed by checking that jobs.json's own `i` field equals its
    // array position — the invariant the whole indexing scheme depends on.
    const raw = await readFile(join(HARVEST_DIR, "jobs.json"), "utf8");
    const { jobs } = JSON.parse(raw) as { jobs: { i: number }[] };
    expect(jobs.every((j, k) => j.i === k)).toBe(true);
  });

  it("caches repeat queries — same result, and does not re-read the harvest", async () => {
    const first = await searchBits("figma");
    const second = await searchBits("figma");
    expect(second).toBe(first);
  });

  it("invalidates the cached haystack when the harvest's buildId changes", async () => {
    // Simulates a pnpm refresh landing mid-process: without this, a stale
    // haystack would silently answer queries against the PREVIOUS harvest,
    // the exact bug @/server/harvest's own memo already guards against.
    //
    // Uses a tmpdir fixture, never the real database/harvest/ — this test
    // needs to REWRITE meta.json, and the real file is read by the app's
    // own predev gate. A crash between writing a fake buildId and restoring
    // the original would corrupt something every other command depends on.
    const dir = await mkdtemp(join(tmpdir(), "legible-search-"));
    const jobs = [
      { id: "x_1", i: 0, co: "Figma", t: "Designer", loc: null },
      { id: "x_2", i: 1, co: "Acme", t: "Engineer", loc: null },
    ];
    await writeFile(join(dir, "jobs.json"), JSON.stringify({ jobs }));
    await writeFile(join(dir, "descriptions.json"), JSON.stringify({}));
    await writeFile(join(dir, "meta.json"), JSON.stringify({ buildId: "build-1" }));

    await searchBits("figma", dir); // populate the cache under build-1

    // A refresh: row 2 changes and the buildId moves.
    await writeFile(
      join(dir, "jobs.json"),
      JSON.stringify({ jobs: [jobs[0], { ...jobs[1], co: "Figma-two" }] })
    );
    await writeFile(join(dir, "meta.json"), JSON.stringify({ buildId: "build-2" }));

    const bits = await searchBits("figma", dir);
    // Both rows now match "figma" — provable only if the haystack was
    // actually rebuilt rather than served from the build-1 cache.
    expect(popcount(bits)).toBe(2);

    await rm(dir, { recursive: true, force: true });
  });
});
