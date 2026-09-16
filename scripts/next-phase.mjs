#!/usr/bin/env node
/**
 * Print the next unbuilt sub-phase, with the model and effort it wants and the
 * exact commands to switch to them.
 *
 * Exists so the model/effort decision never requires opening BUDGET.md and
 * reading a 32-row table. It also surfaces any open bug that phase owns, which
 * is the same pairing audit check 30 enforces: those bugs are part of the
 * phase's definition of done, not a separate errand.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLAN = join(ROOT, "initialBuildPlan");

const dim = (s) => `\x1b[2m${s}\x1b[0m`;
const bold = (s) => `\x1b[1m${s}\x1b[0m`;
const cyan = (s) => `\x1b[36m${s}\x1b[0m`;
const yellow = (s) => `\x1b[33m${s}\x1b[0m`;

/** `**Opus**` / `` `max` `` → `Opus` / `max`. The table bolds for emphasis. */
const plain = (s) => s.replace(/[*`]/g, "").trim();

const rows = [];
for (const line of readFileSync(join(PLAN, "BUDGET.md"), "utf8").split("\n")) {
  const m = line.match(/^\|\s*([0-9]+[a-z])\s*\|(.+)\|\s*$/);
  if (!m) continue;
  const cells = m[2].split("|").map((c) => c.trim());
  if (cells.length < 6) continue;
  const [what, time, tokens, model, effort, done] = cells;
  rows.push({
    id: m[1],
    what: plain(what),
    time: plain(time),
    tokens: plain(tokens),
    model: plain(model),
    effort: plain(effort),
    // "⛔" — descoped, not built and never will be (e.g. 11b, cut when the
    // project became desktop-only). Distinct from "todo": `next` must skip
    // past it rather than getting permanently stuck offering to build it.
    done: done.includes("✅")
      ? "done"
      : done.includes("🔶")
        ? "partial"
        : done.includes("⛔")
          ? "skip"
          : "todo",
  });
}

const next = rows.find((r) => r.done !== "done" && r.done !== "skip");
const doneCount = rows.filter((r) => r.done === "done").length;
const skipCount = rows.filter((r) => r.done === "skip").length;

if (!next) {
  const skipNote = skipCount ? ` (${skipCount} descoped)` : "";
  console.log(`\n  ${bold("Every sub-phase is done.")} ${doneCount}/${rows.length}${skipNote}\n`);
  process.exit(0);
}

// Open bugs this phase is on the hook for — the same pairing check 30 enforces.
const report = readFileSync(join(PLAN, "initial-build-plan-bug-report.md"), "utf8");
const openSection = report.slice(report.lastIndexOf("\n## Open"));
const phase = next.id.replace(/[a-z]$/, "");
const owed = [];
for (const line of openSection.split("\n")) {
  const m = line.match(/^\|\s*(\d+)\s*\|\s*(.+?)\s*\|\s*(\w+)\s*\|\s*`phase-([0-9]+[a-z]?)`/);
  if (!m) continue;
  const owner = m[4];
  if (owner === phase || owner === next.id) {
    owed.push(`#${m[1]} (${m[3]}) — ${m[2].replace(/\*\*/g, "").slice(0, 88)}…`);
  }
}

const label = next.done === "partial" ? " (partially done)" : "";
const skipNote = skipCount ? `, ${skipCount} descoped` : "";
console.log(`
  ${dim(`${doneCount}/${rows.length} sub-phases done${skipNote}`)}

  ${bold(`Next: ${next.id}`)} — ${next.what}${dim(label)}
  ${dim("estimate")}  ${next.time} · ${next.tokens}
  ${dim("spec")}      initialBuildPlan/phase-${phase}/phase-${next.id}.md

  ${bold("Run it with")} ${dim("— one command per message, nothing else in the message")}

      ${cyan(`/model ${next.model.toLowerCase()}`)}
      ${cyan(`/effort ${next.effort.toLowerCase()}`)}
      do phase ${next.id}
`);

if (owed.length) {
  console.log(`  ${yellow("This phase also owns these open bugs")} ${dim("(audit check 30)")}`);
  for (const b of owed) console.log(`      ${b}`);
  console.log();
}
