/**
 * Rebuild `state.json` from `changes.jsonl` alone.
 *
 * The log is the database and the snapshot is a cache, so this is what makes
 * that claim operational rather than rhetorical: delete the snapshot, run this
 * with --write, and your progress comes back.
 *
 *   pnpm run replay            # dry run — reconstruct, compare, print
 *   pnpm run replay --write    # actually write state.json
 */
import { readChanges, maxSeq } from "@/lib/db/changes";
import { CHANGES_PATH, STATE_PATH } from "@/lib/db/paths";
import { DEFAULT_STATE, StateSchema, formatIssues } from "@/lib/db/schema";
import { readStateFresh, replay } from "@/lib/db/state";
import { writeFileAtomic } from "@/lib/db/atomic";

const write = process.argv.includes("--write");

function countEntries(state: Record<string, unknown>): [string, number][] {
  return (
    ["jobs", "moves", "checks", "posted", "myIdeas", "weeks", "chapters"] as const
  ).map((k) => [k, Object.keys(state[k] as object).length]);
}

const { records, tornTail } = await readChanges();

if (records.length === 0) {
  console.log(`\n  ${CHANGES_PATH}\n  No records. Nothing to replay.\n`);
  process.exit(0);
}

const rebuilt = replay(DEFAULT_STATE, records);
const parsed = StateSchema.safeParse(rebuilt);

console.log(`
  replayed  ${records.length} record(s) from ${CHANGES_PATH}
  seq       ${maxSeq(records)}
  updatedAt ${rebuilt.updatedAt}${tornTail ? "\n  NOTE      a torn final line was dropped" : ""}
`);
for (const [k, n] of countEntries(rebuilt as unknown as Record<string, unknown>)) {
  if (n > 0) console.log(`  ${k.padEnd(9)} ${n}`);
}

if (!parsed.success) {
  console.error("\n  The reconstruction FAILS the schema:");
  for (const issue of formatIssues(parsed.error)) console.error(`    - ${issue}`);
  process.exit(1);
}

// Compare against the snapshot, when there is one. Disagreement is the signal
// that something wrote state.json outside the logged path.
let current: Awaited<ReturnType<typeof readStateFresh>> | null = null;
try {
  current = await readStateFresh();
} catch (e) {
  console.warn(`\n  Could not read the current snapshot: ${(e as Error).message}`);
}

if (current) {
  const same = JSON.stringify(current) === JSON.stringify(parsed.data);
  console.log(
    same
      ? "\n  The snapshot matches the log exactly."
      : `\n  MISMATCH: snapshot is at seq ${current.seq}, the log rebuilds to seq ${parsed.data.seq}.`
  );
}

if (write) {
  await writeFileAtomic(STATE_PATH, JSON.stringify(parsed.data, null, 2));
  console.log(`\n  Wrote ${STATE_PATH}\n`);
} else {
  console.log("\n  Dry run. Pass --write to replace state.json.\n");
}
