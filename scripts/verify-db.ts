/**
 * The predev gate. Runs before `next dev`, so a broken database is reported
 * at startup rather than at the first click — by which point you have already
 * lost the thing you were about to do.
 *
 * Exits non-zero on any failure.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { readChanges } from "@/lib/db/changes";
import { HARVEST_DIR, STATE_PATH } from "@/lib/db/paths";
import { DEFAULT_STATE } from "@/lib/db/schema";
import { checkIntegrity, readStateFresh, replay, sameState } from "@/lib/db/state";

const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
const green = (s: string) => `\x1b[32m${s}\x1b[0m`;

let failed = 0;
const ok = (name: string, note = "") =>
  console.log(`  ${green("ok")}   ${name}${note ? dim(`  ${note}`) : ""}`);
const bad = (name: string, lines: string[]) => {
  failed++;
  console.log(`  ${red("FAIL")} ${name}`);
  for (const l of lines) console.log(`       ${l}`);
};

console.log("\n  Legible — database check\n");

/* 1. the snapshot parses and validates */
let state = DEFAULT_STATE;
try {
  state = await readStateFresh();
  const entries = Object.keys(state.jobs).length;
  ok("state.json parses and validates", `seq ${state.seq}, ${entries} job record(s)`);
} catch (e) {
  bad("state.json parses and validates", [
    (e as Error).message,
    `Backups are in ${join(STATE_PATH, "..", ".backups")}.`,
    "To rebuild from the log instead:  pnpm replay -- --write",
  ]);
}

/* 2. the log and the snapshot agree — and heal if the snapshot is behind */
try {
  const result = await checkIntegrity();
  if (result.status === "healed") {
    ok("log and snapshot reconciled", `healed ${result.from} -> ${result.to}`);
  } else {
    ok("log and snapshot agree", `seq ${result.seq}`);
  }
} catch (e) {
  bad("log and snapshot agree", [(e as Error).message]);
}

/* 3. the invariant that makes the log the database */
try {
  const { records, tornTail } = await readChanges();
  if (records.length === 0) {
    ok("replay invariant", "no records yet");
  } else {
    const rebuilt = replay(DEFAULT_STATE, records);
    const current = await readStateFresh();
    if (sameState(rebuilt, current)) {
      ok("replay invariant", `${records.length} record(s) rebuild the snapshot exactly`);
    } else {
      bad("replay invariant", [
        `the log rebuilds to seq ${rebuilt.seq}, the snapshot is at seq ${current.seq}`,
        "Something wrote state.json outside the logged path.",
        "Inspect with:  pnpm replay",
      ]);
    }
    if (tornTail) console.log(`       ${dim("note: a torn final log line was dropped")}`);
  }
} catch (e) {
  bad("replay invariant", [(e as Error).message]);
}

/* 4. the harvest ids are unique, and 5. oldkeys still points at real rows */
try {
  const raw = JSON.parse(await readFile(join(HARVEST_DIR, "jobs.json"), "utf8")) as {
    jobs: { id: string }[];
  };
  const ids = raw.jobs.map((j) => j.id);
  const unique = new Set(ids);
  if (unique.size === ids.length) {
    ok("harvest ids are unique", `${ids.length} rows`);
  } else {
    bad("harvest ids are unique", [
      `${ids.length} rows but only ${unique.size} distinct ids — a duplicate id silently`,
      "merges two requisitions' state. Re-run: pnpm run import:db",
    ]);
  }

  const oldKeys = JSON.parse(await readFile(join(HARVEST_DIR, "oldkeys.json"), "utf8")) as Record<
    string,
    string[]
  >;
  const dangling = Object.entries(oldKeys).filter(([, to]) => to.some((id) => !unique.has(id)));
  if (dangling.length === 0) {
    ok("oldkeys.json matches the current harvest", `${Object.keys(oldKeys).length} legacy keys`);
  } else {
    bad("oldkeys.json matches the current harvest", [
      `${dangling.length} legacy key(s) point at ids no longer in jobs.json,`,
      "so a migration would silently drop them. Re-run: pnpm run import:db",
      ...dangling.slice(0, 3).map(([k]) => `  e.g. ${k}`),
    ]);
  }

  /* 6. state must not reference jobs the harvest no longer has, loudly */
  // `newgrad_` ids are New Grad 2027 cards, not harvested roles (lib/newgrad.ts).
  const orphans = Object.keys(state.jobs).filter(
    (id) => !unique.has(id) && !id.startsWith("newgrad_")
  );
  if (orphans.length === 0) {
    ok("every tracked job still exists in the harvest");
  } else {
    // NOT a failure: roles close, and your record of applying to one is still
    // true after the req disappears. The log's `ref` keeps it readable.
    console.log(
      `  ${dim("note")} ${orphans.length} tracked job(s) are no longer in the harvest ` +
        dim("(closed reqs — your records are kept)")
    );
  }
} catch (e) {
  if ((e as NodeJS.ErrnoException).code === "ENOENT") {
    bad("harvest data present", [
      `${HARVEST_DIR} is missing or incomplete.`,
      "Run:  pnpm run import:db   (or pnpm refresh for a full re-scrape)",
    ]);
  } else {
    bad("harvest data present", [(e as Error).message]);
  }
}

console.log(
  failed === 0
    ? `\n  ${green("database is consistent")}\n`
    : `\n  ${red(`${failed} check(s) failed`)} — fix before starting the dev server\n`
);
process.exit(failed === 0 ? 0 : 1);
