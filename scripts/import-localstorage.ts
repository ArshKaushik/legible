#!/usr/bin/env node
/**
 * Carry the prototype's `localStorage` progress into `database/state.json`.
 *
 * **Dry run by default.** It prints an itemised plan and touches nothing
 * unless you pass `--write`. That default is the whole safety model: this is
 * the one script in the project that writes into real progress, and the
 * failure mode it has to rule out is not "it crashed" but "it silently
 * misfiled five years of your own notes".
 *
 * Usage:
 *   node scripts/import-localstorage.ts ~/Downloads/ls-export-*.json
 *   node scripts/import-localstorage.ts --write ~/Downloads/ls-export-*.json
 *   node scripts/import-localstorage.ts --write --merge ...   # over existing progress
 *   node scripts/import-localstorage.ts --json ...            # the plan as JSON
 *   node scripts/import-localstorage.ts --fanout-statuses=save-later,interested,reach-out
 *
 * Every write goes through the SAME locked/logged/atomic `applyPatches` path
 * the UI uses, with `actor: "import"`. The import is not a special case — it
 * takes the lock, it appends to `changes.jsonl` first, and the replay
 * invariant has to survive it (10c asserts exactly that).
 *
 * The decisions all live in `src/lib/import-legacy.ts`, which is pure and
 * unit-tested. This file is I/O, argument handling and printing.
 */
import { readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
// `@/lib/db/state` rather than the `@/lib/db` barrel: under Node's ESM
// resolver the barrel path collides with the `src/lib/db/` DIRECTORY, and
// the other scripts (`replay.ts`, `verify-db.ts`) import the specific
// modules for the same reason.
import { applyPatches, readState } from "@/lib/db/state";
import {
  mergePending,
  partitionRedundant,
  planImport,
  type ImportPlan,
  type RawExport,
} from "@/lib/import-legacy";
import { FANOUT_SAFE } from "@/lib/import-resolve";
import type { PendingRecord } from "@/lib/import-legacy";
import { STATUS_VALUES, type JobStatus } from "@/lib/statuses";

const ROOT = process.cwd();
const OLDKEYS = join(ROOT, "database/harvest/oldkeys.json");
const PENDING = join(ROOT, "database/import-pending.json");

const dim = (s: string) => `\x1b[2m${s}\x1b[0m`;
const bold = (s: string) => `\x1b[1m${s}\x1b[0m`;
const red = (s: string) => `\x1b[31m${s}\x1b[0m`;
const green = (s: string) => `\x1b[32m${s}\x1b[0m`;
const yellow = (s: string) => `\x1b[33m${s}\x1b[0m`;

function die(message: string): never {
  console.error(`\n  ${red("cannot import")} ${message}\n`);
  process.exit(1);
}

/**
 * `--fanout-statuses=a,b,c` — the one shortcut for the 44 ambiguous keys, and
 * off unless asked for.
 *
 * A status outside `FANOUT_SAFE` is a hard error rather than a filtered-out
 * warning: someone typing `--fanout-statuses=applied` is asking for exactly
 * the thing that would assert an application they never made, and quietly
 * doing less than they asked would hide that the flag did nothing.
 */
function parseFanout(argv: string[]): JobStatus[] {
  const arg = argv.find((a) => a.startsWith("--fanout-statuses"));
  if (!arg) return [];
  const value = arg.slice("--fanout-statuses".length).replace(/^=/, "");
  if (!value) {
    die(
      "--fanout-statuses needs a value.\n\n" +
        `  Only these are allowed: ${bold(FANOUT_SAFE.join(", "))}\n` +
        "  --fanout-statuses=save-later,interested,reach-out"
    );
  }
  const asked = value.split(",").map((s) => s.trim()).filter(Boolean);

  const unknown = asked.filter((s) => !(STATUS_VALUES as readonly string[]).includes(s));
  if (unknown.length) die(`${unknown.join(", ")} is not a status. Known: ${STATUS_VALUES.join(", ")}`);

  const unsafe = asked.filter((s) => !FANOUT_SAFE.includes(s as JobStatus));
  if (unsafe.length) {
    die(
      `${bold(unsafe.join(", "))} cannot be fanned out.\n\n` +
        "  An ambiguous old key matches several requisitions, and those statuses are\n" +
        "  facts about ONE of them — copying them to all would assert something you\n" +
        "  never did. /import asks you instead.\n\n" +
        `  Fannable: ${FANOUT_SAFE.join(", ")}`
    );
  }
  return asked as JobStatus[];
}

/**
 * The pending file as it stands, or empty if there isn't one yet.
 *
 * A malformed file is fatal rather than replaced: it holds decisions that
 * exist nowhere else, so overwriting it on a parse error is exactly the
 * `catch { return DEFAULT }` failure this project refuses elsewhere.
 */
async function readPending(): Promise<PendingRecord[]> {
  let raw: string;
  try {
    raw = await readFile(PENDING, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    die(`could not read ${PENDING} — ${(e as Error).message}`);
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("not an array");
    return parsed as PendingRecord[];
  } catch (e) {
    die(
      `${PENDING} is not readable JSON — ${(e as Error).message}.\n\n` +
        "  It holds which requisition you picked for each ambiguous key, which is\n" +
        "  recorded nowhere else, so it will not be overwritten. Fix or move it."
    );
  }
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const write = argv.includes("--write");
  const merge = argv.includes("--merge");
  const asJson = argv.includes("--json");
  const fanout = parseFanout(argv);
  const files = argv.filter((a) => !a.startsWith("--"));

  if (files.length === 0) {
    die(
      "no export files given.\n\n" +
        `  Run ${bold("scripts/export-localstorage.js")} in the browser console on each of\n` +
        "  jobs.html, dashboard.html and social.html — in every browser profile you\n" +
        "  have used them in — then pass every downloaded file here.\n\n" +
        "  node scripts/import-localstorage.ts ~/Downloads/ls-export-*.json"
    );
  }

  const exports: RawExport[] = [];
  for (const file of files) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(await readFile(file, "utf8"));
    } catch (e) {
      die(`${file} is not readable JSON — ${(e as Error).message}`);
    }
    const entries = (parsed as RawExport)?.entries;
    if (!entries || typeof entries !== "object") {
      die(`${file} has no "entries" object. Was it produced by export-localstorage.js?`);
    }
    exports.push({ ...(parsed as RawExport), page: (parsed as RawExport).page ?? basename(file) });
  }

  let oldkeys: Record<string, string[]>;
  try {
    oldkeys = JSON.parse(await readFile(OLDKEYS, "utf8"));
  } catch {
    die(`${OLDKEYS} is missing. Run \`pnpm run import:db\` to build the harvest first.`);
  }

  // Read BEFORE planning so the refusal below happens before any work.
  const current = await readState();
  if (current.seq > 0 && write && !merge) {
    die(
      `database/state.json already has progress (seq ${current.seq}, ` +
        `${Object.keys(current.jobs).length} job record(s)).\n\n` +
        "  Re-running an import over existing progress can only either duplicate or\n" +
        `  overwrite it, so it needs ${bold("--merge")} said out loud. With --merge, any\n` +
        "  patch the state already satisfies is skipped entirely — so a second run\n" +
        "  writes nothing, not even a fresh `updatedAt` — and an existing\n" +
        "  `applied`/`at` date is never rewritten."
    );
  }

  const plan = planImport({ exports, oldkeys, fanout });
  // What the state already says is skipped rather than re-written. Without
  // this, a second `--merge` run refreshes every `updatedAt` and appends a
  // log line per patch, which is churn that also makes `updatedAt` lie.
  const { apply, alreadyCurrent } = partitionRedundant(current, plan.patches);

  if (asJson) {
    console.log(JSON.stringify(plan, null, 2));
    return;
  }

  report(plan, { write, merge, files, fanout, alreadyCurrent: alreadyCurrent.length });

  if (!write) {
    console.log(
      `  ${bold("Dry run — nothing was written.")}\n` +
        `  Re-run with ${bold("--write")} to apply the ${apply.length} patch(es) above.\n`
    );
    return;
  }

  if (apply.length === 0) {
    console.log(`  ${yellow("Nothing to apply.")} The state already says all of it.\n`);
  } else {
    const next = await applyPatches(apply, { actor: "import" });
    console.log(
      `  ${green("applied")} ${apply.length} patch(es) — state.json is now at seq ${next.seq}\n`
    );
  }

  // The leftovers go to a file 10b reads and 10c never shrinks. Written even
  // when empty, so its absence always means "the import has not been run".
  //
  // Answers given in /import are carried across a re-run. Without this, a
  // second `--merge` resets every `resolvedAt` to null and /import asks all 44
  // questions again — the state patches are idempotent so nothing is
  // corrupted, but the record of WHICH requisition you picked is destroyed,
  // and that record is the entire reason the file is git-tracked.
  const previous = await readPending();
  const pending = mergePending({ previous, plan, stamp: new Date().toISOString() });
  const carried = pending.length - (plan.jobs.ambiguous.length + plan.jobs.unmatched.length + plan.jobs.fannedOut.length);

  await writeFile(PENDING, JSON.stringify(pending, null, 2) + "\n", "utf8");
  const open = pending.filter((i) => i.resolvedAt === null).length;
  console.log(
    `  wrote ${pending.length} pending item(s) to ${dim("database/import-pending.json")}` +
      ` ${dim(`— ${open} still to answer at /import`)}` +
      (carried > 0 ? dim(`\n  ${carried} earlier answer(s) kept though the key is gone`) : "") +
      "\n"
  );
}

function report(
  plan: ImportPlan,
  ctx: {
    write: boolean;
    merge: boolean;
    files: string[];
    fanout: readonly JobStatus[];
    alreadyCurrent: number;
  }
): void {
  const { counts, jobs } = plan;
  console.log(`\n  ${bold("Legible — legacy import")} ${dim(ctx.write ? "(writing)" : "(dry run)")}`);
  console.log(dim(`  ${counts.exports} export file(s), ${counts.keysSeen} distinct key(s)`));
  for (const f of ctx.files) console.log(dim(`    ${f}`));

  console.log(`\n  ${bold("Jobs")}`);
  console.log(`    ${green(String(jobs.matched.length).padStart(4))}  matched — will be applied`);
  console.log(`    ${yellow(String(jobs.ambiguous.length).padStart(4))}  ambiguous — the old key matches several requisitions`);
  console.log(`    ${yellow(String(jobs.unmatched.length).padStart(4))}  unmatched — no such requisition in this harvest`);
  if (ctx.fanout.length) {
    console.log(
      `    ${green(String(jobs.fannedOut.length).padStart(4))}  fanned out to every candidate ` +
        dim(`(--fanout-statuses=${ctx.fanout.join(",")})`)
    );
  }
  console.log(dim(`    ${String(counts.emptyJobRecordsDropped).padStart(4)}  empty records dropped (the old page wrote one on every change)`));

  for (const b of jobs.matched.slice(0, 12)) {
    const bits = [
      b.record.status,
      b.record.applied ? `applied ${b.record.applied}` : null,
      b.record.note ? `note ${b.record.note.length} chars` : null,
    ].filter(Boolean);
    console.log(dim(`      ${b.legacyKey} → ${b.id}  [${bits.join(", ")}]`));
  }
  if (jobs.matched.length > 12) console.log(dim(`      … ${jobs.matched.length - 12} more`));

  if (jobs.fannedOut.length) {
    console.log(`\n  ${bold("Fanned out")} ${dim("— you asked for this with --fanout-statuses")}`);
    for (const b of jobs.fannedOut) {
      console.log(
        `    ${b.legacyKey} ${dim(`→ all ${b.ids.length} candidates, "${b.record.status}"`)}`
      );
    }
  }

  if (jobs.ambiguous.length) {
    console.log(`\n  ${bold("Ambiguous")} ${dim("— nothing is guessed; /import asks you")}`);
    for (const b of jobs.ambiguous) {
      console.log(`    ${b.legacyKey} ${dim(`→ ${b.ids.length} candidates`)}`);
      const bits = [
        b.record.status,
        b.record.applied ? `applied ${b.record.applied}` : null,
        b.record.note ? "has a note" : null,
      ].filter(Boolean);
      console.log(dim(`      old record: ${bits.join(", ") || "(empty)"}`));
    }
  }

  if (jobs.unmatched.length) {
    console.log(`\n  ${bold("Unmatched")} ${dim("— kept as a record, never reassigned")}`);
    for (const b of jobs.unmatched) console.log(dim(`    ${b.legacyKey}`));
  }

  console.log(`\n  ${bold("Everything else")}`);
  for (const [label, n] of [
    ["moves (plan ticks)", counts.moves],
    ["monthly checks", counts.checks],
    ["posted ideas", counts.posted],
    ["your own ideas", counts.ideas],
    ["weekly log", counts.weeks],
    ["book chapters", counts.chapters],
  ] as const) {
    console.log(`    ${String(n).padStart(4)}  ${label}`);
  }
  if (counts.ideaDefaultsDropped) {
    console.log(dim(`    ${String(counts.ideaDefaultsDropped).padStart(4)}  render-time idea defaults not migrated (pillar, mins, platform, …)`));
  }

  if (plan.conflicts.length) {
    console.log(`\n  ${red(bold("Conflicts between exports"))} ${dim("— two browsers disagree; neither is picked")}`);
    for (const c of plan.conflicts) {
      console.log(`    ${c.key}`);
      for (const v of c.values) console.log(dim(`      ${v.slice(0, 120)}`));
    }
  }

  if (plan.issues.length) {
    console.log(`\n  ${yellow(bold("Issues"))} ${dim("— reported, never dropped silently")}`);
    for (const i of plan.issues.slice(0, 20)) {
      console.log(`    ${i.key}`);
      console.log(dim(`      ${i.reason}`));
    }
    if (plan.issues.length > 20) console.log(dim(`    … ${plan.issues.length - 20} more (use --json for all)`));
  }

  if (plan.unrecognised.length) {
    console.log(`\n  ${yellow(bold("Unrecognised keys"))} ${dim("— matched arsh.*.v1. but no known family")}`);
    for (const u of plan.unrecognised) {
      console.log(`    ${u.key}`);
      console.log(dim(`      ${(u.value ?? "").slice(0, 120)}`));
    }
  }

  const toApply = plan.patches.length - ctx.alreadyCurrent;
  console.log(
    `\n  ${bold(`${toApply} patch(es)`)} to apply` +
      (ctx.alreadyCurrent
        ? dim(`, ${ctx.alreadyCurrent} skipped because the state already says it`)
        : "") +
      "\n"
  );
}

await main();
