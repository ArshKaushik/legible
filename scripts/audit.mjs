#!/usr/bin/env node
/**
 * Design-system audit — phase 13a.
 *
 * Makes the rules mechanical so they cannot drift. Static checks always run;
 * the live check is skipped with a notice when no dev server is up, so this
 * works in CI too.
 *
 *   pnpm run audit
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const SRC = join(ROOT, "src");
const UI = join(SRC, "components", "ui");

let failed = 0;
const pass = (n, t) => console.log(`  \x1b[32mok  \x1b[0m ${String(n).padStart(2)}  ${t}`);
const fail = (n, t, d) => {
  failed++;
  console.log(`  \x1b[31mFAIL\x1b[0m ${String(n).padStart(2)}  ${t}`);
  for (const line of [].concat(d)) console.log(`          ${line}`);
};
const skip = (n, t, why) =>
  console.log(`  \x1b[33mskip\x1b[0m ${String(n).padStart(2)}  ${t} — ${why}`);

/** Every source file, optionally excluding stock shadcn output. */
function files(dir, { includeUi = false } = {}) {
  const out = [];
  (function walk(d) {
    for (const e of readdirSync(d)) {
      const p = join(d, e);
      if (statSync(p).isDirectory()) {
        if (!includeUi && p === UI) continue;
        walk(p);
      } else if (/\.(tsx?|css)$/.test(p)) out.push(p);
    }
  })(dir);
  return out;
}
const read = (p) => ({ path: relative(ROOT, p), text: readFileSync(p, "utf8") });
const appFiles = files(SRC).map(read);
const css = readFileSync(join(SRC, "app", "globals.css"), "utf8");

/** Hits with file:line, ignoring // and /* comment lines. */
function scan(pattern, list = appFiles, { skipComments = true } = {}) {
  const hits = [];
  for (const { path, text } of list) {
    text.split("\n").forEach((line, i) => {
      const t = line.trim();
      if (skipComments && (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*"))) return;
      const m = line.match(pattern);
      if (m) hits.push(`${path}:${i + 1}  ${m[0]}`);
    });
  }
  return hits;
}

/**
 * Same comment-line filter `scan()` applies, but returns joined TEXT rather
 * than per-line matches — for checks that need a multi-line regex (like
 * check 25's tag-with-attributes pattern) rather than a single-line one.
 * Without this, a doc comment merely naming a component tag — `` `<Bar>`
 * grouping places multiple series... `` — reads as a real, unanimated mark
 * and fails the check. Found the first time a chart's own doc comment
 * explained why it does NOT use Recharts' `<Bar>`.
 */
function stripComments(text) {
  return text
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      return !(t.startsWith("//") || t.startsWith("*") || t.startsWith("/*"));
    })
    .join("\n");
}

console.log("\n  Legible — design-system audit\n");

// 18 ─ no bespoke tokens survive from the pre-preset theme.
//      `nums` needs a guard: `tabular-nums` is stock Tailwind and legitimate.
{
  const t = "no bespoke tokens (the pre-preset theme is fully gone)";
  const hits = scan(
    /\b(?:text-(?:ink|ink-2|ink-3|micro|ui|body|reading)|bg-(?:paper|plane|leg|cap|ok)(?:-wash)?|border-rule(?:-2)?|ring-(?:leg|rule)|w-panel|max-w-jd)\b|(?<!tabular-)\bnums\b/
  );
  if (hits.length) fail(18, t, hits);
  else pass(18, t);
}

// 19 ─ no raw colours. Two legal exceptions, both deliberate:
//      - globals.css declares --success, the ONE addition beyond the preset
//        (no --success-foreground — see globals.css's own note on why
//        --destructive has no foreground token either). Everything else
//        there must be oklch, i.e. preset output. A second raw hex token
//        would mean a second undocumented addition.
//      - /system holds the colour claims, which exist to be measured — FOUR
//        literal hexes, not two: --success and --destructive each have a
//        genuinely different value per mode (unlike the chart tokens, which
//        share one value across both — the assumption bug #126 got wrong),
//        so both modes are measured, not just light.
{
  const t = "no raw colours (one documented token, four measured claims)";
  const CLAIMS = new Set(["#e7000b", "#2f6b4f", "#ffffff", "#5ebc7b", "#ff6467", "#0a0a0a"]);
  const hits = scan(/#[0-9a-fA-F]{6}\b|rgba?\([^)]*\)/).filter((h) => {
    const v = h.split(/\s+/).pop().toLowerCase();
    if (h.includes("app/system/page.tsx") && CLAIMS.has(v)) return false;
    return true;
  }).filter((h) => !h.includes("globals.css"));

  // globals.css gets its own, stricter rule.
  css.split("\n").forEach((line, i) => {
    const m = line.match(/#[0-9a-fA-F]{6}\b|rgba?\([^)]*\)/);
    if (!m) return;
    if (line.trim().startsWith("/*") || line.trim().startsWith("*")) return;
    if (/^\s*--success:/.test(line)) return;  // the one addition
    hits.push(`globals.css:${i + 1}  ${m[0]}  (only --success may be a raw literal)`);
  });
  if (hits.length) fail(19, t, hits);
  else pass(19, t);
}

// 20 ─ colour reaching a chart must be a shadcn token or a ChartStyle-injected
//      --color-*. A raw bespoke var() fails SILENTLY when the token changes,
//      which is how the axis ticks vanished in phase 0.
{
  const t = "no non-shadcn var() reaching a chart";
  const OK = /^--(?:color-|chart-|muted-foreground|accent|border|foreground|background|primary|card|ring|destructive|success)/;
  const hits = [];
  for (const { path, text } of appFiles) {
    for (const m of text.matchAll(/(?:fill|stroke)[:=]\s*[{"]?"?var\((--[a-z0-9-]+)\)/g)) {
      if (!OK.test(m[1])) hits.push(`${path}  ${m[1]}`);
    }
  }
  if (hits.length) fail(20, t, hits);
  else pass(20, t);
}

// 21 ─ the preset is what defines the design system; drift here is silent.
{
  const t = "components.json matches preset b1D0dxoG";
  const c = JSON.parse(readFileSync(join(ROOT, "components.json"), "utf8"));
  const want = { style: "base-mira", baseColor: "neutral", iconLibrary: "lucide" };
  const got = { style: c.style, baseColor: c.tailwind.baseColor, iconLibrary: c.iconLibrary };
  const bad = Object.entries(want).filter(([k, v]) => got[k] !== v);
  if (bad.length) fail(21, t, bad.map(([k, v]) => `${k}: want ${v}, got ${got[k]}`));
  else pass(21, t);
}

// 22 ─ @theme inline resolves at PARSE time, so a self-referential font var
//      emits nothing. And the font classNames must sit on <html>.
{
  const t = "fonts resolve (no circular var, variables on <html>)";
  const bad = [];
  if (/--font-sans:\s*var\(--font-sans\)/.test(css))
    bad.push("globals.css: --font-sans: var(--font-sans) is circular");
  const layout = readFileSync(join(SRC, "app", "layout.tsx"), "utf8");
  if (!/<html[^>]*className=\{cn\([^)]*\.variable/s.test(layout))
    bad.push("layout.tsx: font variables are not on <html>");
  if (bad.length) fail(22, t, bad);
  else pass(22, t);
}

// 23 ─ the flat 4px radius broke stock input-group (calc(var(--radius) - 5px)
//      computed to -1px). The preset's radius must win.
{
  const t = "radius is the preset's, not the old flat 4px";
  if (/--radius:\s*4px/.test(css)) fail(23, t, ["globals.css still sets --radius: 4px"]);
  else pass(23, t);
}

// 24 ─ two y-scales make the crossover an artifact of how you scaled the axes.
{
  const t = "no dual-axis charts";
  const hits = scan(/yAxisId/);
  if (hits.length) fail(24, t, hits);
  else pass(24, t);
}

// 25 ─ Recharts grows marks from width 0, and a width-0 Rectangle returns null.
//      Checking the cause beats diffing two renders.
{
  const t = "every chart mark has isAnimationActive={false}";
  const bad = [];
  for (const { path, text } of appFiles) {
    for (const m of stripComments(text).matchAll(
      /<(Bar|Line|Area|Scatter|Pie|Radar)\b([\s\S]*?)\/?>/g
    )) {
      if (!/isAnimationActive=\{false\}/.test(m[2])) bad.push(`${path}  <${m[1]}> animates`);
    }
  }
  if (bad.length) fail(25, t, bad);
  else pass(25, t);
}

// 27 ─ arbitrary values, with a documented exception list. Anything not here is
//      drift and should use the scale.
{
  const t = "no undocumented arbitrary values";
  const EXCEPT = [
    /grid-cols-\[/,        // layout grids have no scale equivalent
    /min-h-\[\d+dvh\]|min-h-\[\d+vh\]/, // viewport-relative
    /text-\[0\.625rem\]/,  // mirrors base-mira's own badge size
    /border-\[CanvasText\]/, // forced-colors system keyword
    /h-\[260px\]/,         // chart height — candidate to tokenise
    /h-\[3px\]/,           // Fit meter track/fill — the phase-3b spec's own
                            // "3px meter bar"; the scale's nearest steps
                            // (h-0.5=2px, h-1=4px) are both a visible miss
    /h-\[calc\(100dvh-13rem\)\]/, // /jobs' virtualised scroll region (7a) —
                            // an estimated remainder height, not a scale
                            // step; no Tailwind size expresses "the viewport
                            // minus everything above this specific region"
    /min-h-\[24rem\]/,     // the same region's floor, so it does not
                            // collapse on a very short viewport
    /w-\[32%\]|w-\[20%\]/, // Skill Analysis queue table (15b) — mirrors the
                            // prototype's own `.qtbl` column-width rule
                            // verbatim (`dashboard.html:253-254`). No
                            // Tailwind scale step expresses "32% of a table
                            // row"; these are proportions, not sizes
    /bg-\[color-mix\(in_oklch,var\(--muted\)_50%,var\(--background\)\)\]/,
                            // /jobs' pinned columns (2026-11-26): the row's
                            // hover tint (bg-muted/50) made opaque, so the
                            // columns scrolling underneath do not show through
    /w-\[30vw\]/,          // the role panel (2026-11-26): the user's rule is
                            // 30% of the window; no scale step is a vw share
    /^(?:has-|group-|data-|aria-|supports-|peer-|in-)/, // variant syntax, not a value
  ];
  const hits = [];
  for (const { path, text } of appFiles) {
    text.split("\n").forEach((line, i) => {
      const tr = line.trim();
      if (tr.startsWith("//") || tr.startsWith("*")) return;
      for (const m of line.matchAll(/[a-z][a-z-]*-\[[^\]]+\]/g)) {
        const v = m[0];
        if (EXCEPT.some((r) => r.test(v))) continue;
        hits.push(`${path}:${i + 1}  ${v}`);
      }
    });
  }
  if (hits.length) fail(27, t, hits);
  else pass(27, t);
}

// 28 ─ the README quotes harvest figures in eight places, and `pnpm refresh`
//      moves every one of them. CLAUDE.md requires the README to be current
//      before a push; this makes that mechanical rather than remembered.
//
//      Each figure is matched IN CONTEXT, not with a bare includes(). A
//      substring test passes as long as the number appears somewhere, so
//      updating two of three occurrences of "841" would look clean -- which
//      is exactly what the first version of this check let through. The
//      capture group is the README's assertion; it must equal the harvest.
{
  const t = "README figures match the current harvest";
  const meta = JSON.parse(
    readFileSync(join(ROOT, "database/harvest/meta.json"), "utf8")
  );
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  const fmt = (v) =>
    typeof v === "number" && v >= 1000 ? v.toLocaleString("en-US") : String(v);

  // [label, key, regex with exactly one capture group]
  const CLAIMS = [
    ["lede", "n_jobs", /and ([\d,]+) live design roles/],
    ["/jobs row", "n_jobs", /The ([\d,]+)-role board/],
    ["/funded row", "n_funded", /\| ([\d,]+) recently funded companies/],
    ["/companies row", "n_companies", /\| ([\d,]+) companies behind the board/],
    ["harvest date", "pipelineGenerated", /Current harvest: \*\*([\d-]+)\*\*/],
    ["harvest roles", "n_jobs", /Current harvest: \*\*[\d-]+\*\*, ([\d,]+) roles/],
    ["harvest live", "n_live", /([\d,]+) live, [\d,]+ with\s*\n?\s*stated pay/],
    ["harvest pay", "n_withcomp", /([\d,]+) with\s*\n?\s*stated pay/],
    ["companies probed", "companies_probed", /from ([\d,]+) companies probed/],
    ["jobs scanned", "jobs_scanned", /and ([\d,]+) open jobs scanned/],
  ];

  const bad = [];
  for (const [label, key, re] of CLAIMS) {
    const m = readme.match(re);
    if (!m) {
      bad.push(`${label}: sentence not found -- the README was reworded, so this claim is no longer checked`);
    } else if (m[1] !== fmt(meta[key])) {
      bad.push(`${label}: README says ${m[1]}, harvest says ${fmt(meta[key])} (${key})`);
    }
  }
  if (bad.length) fail(28, t, bad);
  else pass(28, t);
}

// 29 ─ patch.ts is the reducer the SERVER and the CLIENT both run: the browser
//      for optimistic updates, the server for the persisted write. A clock, a
//      random, or an fs call in there makes those two disagree by a round-trip
//      -- the optimistic row says one thing and the saved row says another,
//      with no error anywhere.
//
//      Comments are stripped first. The phase spec verifies this with a bare
//      `grep -c "Date.now"`, which fires on the doc comment that explains why
//      Date.now is banned -- a check that fails on its own documentation
//      teaches you to ignore it.
{
  const t = "the reducer is pure (no clock, no fs, no randomness)";
  const src = readFileSync(join(ROOT, "src/lib/db/patch.ts"), "utf8");
  const code = src
    .replace(/\/\*[\s\S]*?\*\//g, "")   // block comments
    .replace(/\/\/[^\n]*/g, "");          // line comments

  const bad = [];
  for (const [re, what] of [
    [/\bDate\s*\.\s*now\b|\bnew\s+Date\b/, "reads the clock"],
    [/\bMath\s*\.\s*random\b|\bcrypto\s*\.\s*randomUUID\b/, "uses randomness"],
    [/\bnode:|\brequire\s*\(|\bprocess\s*\./, "reaches the platform"],
  ]) {
    if (re.test(code)) bad.push(`patch.ts ${what} — the client and server would diverge`);
  }

  // Every import must be type-only, or a runtime dependency can drag any of
  // the above in transitively without tripping the greps above.
  for (const line of src.split("\n")) {
    if (/^\s*import\s/.test(line) && !/^\s*import\s+type\s/.test(line)) {
      bad.push(`patch.ts has a runtime import: ${line.trim()}`);
    }
  }

  if (bad.length) fail(29, t, bad);
  else pass(29, t);
}

// 30 ─ a deferred bug must not outlive the phase that owns it.
//
//      Parking a defect is only honest if something drags you back to it. The
//      bug report's Open table names an owning phase as a `phase-N` token;
//      BUDGET.md marks sub-phases done. If every sub-phase of the owner is
//      done and the item is still open, it was not deferred -- it was dropped.
//
//      Because the last phase cannot be marked done while anything is open,
//      "the plan is finished" and "there are no known bugs" become the same
//      event, which is the reason this check exists rather than a promise to
//      remember.
{
  const t = "no open bug outlives the phase that owns it";
  const PLAN = join(ROOT, "initialBuildPlan");
  const report = readFileSync(join(PLAN, "initial-build-plan-bug-report.md"), "utf8");
  const budget = readFileSync(join(PLAN, "BUDGET.md"), "utf8");

  // BUDGET rows look like: | 1a | ... | ✅ |   (only ✅ counts as done)
  // Read the Done column BY INDEX, not as the end of the line: BUDGET.md gained
  // a trailing description column, and "last cell" silently became the prose.
  const subphases = new Map();
  for (const line of budget.split("\n")) {
    const m = line.match(/^\|\s*([0-9]+[a-z])\s*\|(.*)\|\s*$/);
    if (!m) continue;
    const cells = m[2].split("|").map((c) => c.trim());
    const done = cells[5] ?? "";                       // what · time · tokens · model · effort · DONE
    subphases.set(m[1], done.includes("✅"));
  }

  // Everything under the final "## Open" heading.
  const open = report.slice(report.lastIndexOf("\n## Open"));
  const bad = [];
  for (const line of open.split("\n")) {
    const row = line.match(/^\|\s*(\d+)\s*\|.*?\|\s*`phase-([0-9]+[a-z]?)`\s*\|/);
    if (!row) continue;
    const [, id, owner] = row;

    const owned = [...subphases.keys()].filter((k) =>
      /[a-z]$/.test(owner) ? k === owner : k.replace(/[a-z]$/, "") === owner
    );
    if (owned.length === 0) {
      bad.push(`bug #${id} names phase-${owner}, which is not in BUDGET.md`);
    } else if (owned.every((k) => subphases.get(k))) {
      bad.push(
        `bug #${id} is still open, but phase-${owner} (${owned.join(", ")}) is marked done ` +
          `— fix it now, or move it to a later phase and say why`
      );
    }
  }

  if (bad.length) fail(30, t, bad);
  else pass(30, t);
}

// 26 ─ live. Every nav link must resolve; five of them 404'd before 0d.
//
//      DERIVED from the three nav tables, not a hardcoded list. It used to be
//      a literal seven-route array, which silently stopped covering the nav
//      the moment 14a added `/social`: the check still reported "every nav
//      route returns 200" while checking 7 of 9. A list that has to be
//      updated by hand is a check that quietly narrows every time the app
//      grows, which is the same failure as no check at all.
const navSource = (p) => readFileSync(join(SRC, p), "utf8");
const hrefsIn = (text) => [...text.matchAll(/href:\s*"(\/[^"]*)"/g)].map((m) => m[1]);
const ROUTES = [
  // top-level rail
  ...hrefsIn(navSource("lib/nav.ts")),
  // /social's five tabs
  ...hrefsIn(navSource("components/social/social-nav.tsx")),
  // /skill-analysis's thirteen views, which are slugs rather than hrefs
  ...[...navSource("lib/skill-analysis-nav.ts").matchAll(/slug:\s*"([^"]+)"/g)].map(
    (m) => `/skill-analysis/${m[1]}`
  ),
];
const t26 = `every nav route returns 200 (${ROUTES.length} routes)`;
try {
  const codes = await Promise.all(
    ROUTES.map(async (r) => {
      const res = await fetch(`http://localhost:3000${r}`, { signal: AbortSignal.timeout(20000) });
      return [r, res.status];
    })
  );
  const bad = codes.filter(([, c]) => c !== 200);
  if (bad.length) fail(26, t26, bad.map(([r, c]) => `${r} -> ${c}`));
  else pass(26, t26);
} catch {
  skip(26, t26, "no dev server on :3000");
}

// 31–34 ─ the design rules in DESIGN.md that a pattern can catch. Each
//         comes from a correction the user made on 2026-11-25 (written up
//         with its reason in DESIGN.md); a check runs every time, where a
//         sentence in a long file gets skipped.
const nonTest = appFiles.filter((f) => !f.path.includes(".test."));
const uiAndApp = files(SRC, { includeUi: true }).map(read).filter((f) => !f.path.includes(".test."));

// 31 ─ pages fill the content width (DESIGN.md › Layout). A reading-width
//      cap belongs on paragraphs (max-w-prose), never on a page or a view.
{
  const t = "no page-wide width caps (pages fill the content width)";
  const EXEMPT = new Map([
    // Fixed-size SVG charts: drawn at a size, scaling them up scales text.
    ["src/components/skill-analysis/demand-chart.tsx", "fixed-size SVG"],
    ["src/components/skill-analysis/cluster-chart.tsx", "fixed-size SVG"],
    // Draws at its measured width (useDrawWidth) up to this cap, so text keeps
    // its size; past 672px the 0–100% bars would only get harder to compare.
    ["src/components/skill-analysis/freq-chart.tsx", "measured SVG, capped"],
    // A three-figure stat row, not a page: spread across 1,200px the figures
    // stop reading as one group.
    ["src/components/skill-analysis/queue-view.tsx", "stat row"],
    // Documented in place: label + button pairs would sit 900px apart.
    ["src/components/import/import-view.tsx", "label/button pairs"],
  ]);
  const hits = scan(/\bmax-w-(?:xl|[2-7]xl)\b/, nonTest).filter(
    (h) => !EXEMPT.has(h.split(":")[0])
  );
  if (hits.length) fail(31, t, hits);
  else pass(31, t);
}

// 32 ─ grayscale palette (DESIGN.md › Colour): emphasis is --primary, never
//      a hue. Status colour comes from tokens (--success, --destructive).
{
  const t = "no hue palette classes (grayscale; emphasis is --primary)";
  const hits = scan(
    /\b(?:text|bg|border|fill|stroke|ring|from|to|via)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/,
    nonTest
  );
  if (hits.length) fail(32, t, hits);
  else pass(32, t);
}

// 33 ─ sentence case, no tracked capitals (DESIGN.md › Typography).
{
  const t = "no uppercase or letter-spaced labels";
  // The one exception, chosen by the user on 2026-11-26: the main sidebar's
  // section headings (Job, Skill, Others) are 10px capitals so they never
  // read as links. Exempt by file, so caps anywhere else still fail.
  const EXEMPT = new Set(["src/components/rail/rail.tsx"]);
  const hits = scan(/\buppercase\b|\btracking-wid(?:e|er|est)\b/, nonTest).filter(
    (h) => !EXEMPT.has(h.split(":")[0])
  );
  if (hits.length) fail(33, t, hits);
  else pass(33, t);
}

// 34 ─ name what transitions (DESIGN.md › Motion). `transition-all` also
//      animates layout properties nobody meant to animate. Stock components
//      included: button, tabs and badge were fixed by hand.
{
  const t = "no transition-all (name the properties)";
  const hits = scan(/\btransition-all\b/, uiAndApp);
  if (hits.length) fail(34, t, hits);
  else pass(34, t);
}

// 35 ─ one page header (DESIGN.md › Layout). Every page title goes through
//      PageHeader, which decides beside-or-underneath from the title's
//      length; a hand-written <h1> skips that rule. error.tsx is exempt: an
//      error boundary has no helper text and must not import page chrome.
{
  const t = "every page title goes through PageHeader";
  const EXEMPT = new Set(["src/components/page-header.tsx", "src/app/error.tsx"]);
  const hits = scan(/<h1\b/, nonTest).filter((h) => !EXEMPT.has(h.split(":")[0]));
  if (hits.length) fail(35, t, hits);
  else pass(35, t);
}

console.log(
  failed
    ? `\n  \x1b[31m${failed} check(s) failed\x1b[0m\n`
    : "\n  \x1b[32mall checks passed\x1b[0m\n"
);
process.exit(failed ? 1 : 0);
