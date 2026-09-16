#!/usr/bin/env node
/**
 * The visual + operational sweep: every route, both desktop widths, both
 * colour modes, checked for the things a unit test cannot see.
 *
 * Complements `scripts/screenshot.mjs` (which just captures). This one
 * ASSERTS, and prints only what looks wrong:
 *
 * - a non-200 response
 * - console errors or warnings, including React hydration mismatches
 * - the page scrolling horizontally (as opposed to a container that is
 *   deliberately scrollable)
 * - any element whose content overflows its own box without an overflow
 *   style to handle it
 * - text rendered in the same colour as its background
 * - a route with zero or several `<h1>`s
 *
 * Desktop-only widths, per the 2026-09-16 scope decision in
 * `initialBuildPlan/README.md`: 1440 is the wide case, 1024 the narrow-but-
 * still-desktop one where every `md:`/`lg:` breakpoint actually bites.
 *
 * Needs `pnpm dev` already running. Found four real bugs on its first run
 * (bug-report #112-#115), including one hydration error that fired on every
 * page load for anyone who had ever clicked the theme toggle.
 *
 * One known false positive, left deliberately rather than special-cased:
 * the stock Checkbox reports `scrollWidth 26 > clientWidth 14` on its 16px
 * box. It renders correctly at every width and in both modes — the
 * heuristic is worth keeping loose enough to catch real clipping.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const OUT = "/private/tmp/claude-501/-Users-arshkaushik-Desktop-skill-assessment/cb0f837e-31ee-4f4a-9c2b-ef373be39866/scratchpad/sweep";
mkdirSync(OUT, { recursive: true });
const ROUTES = ["/jobs", "/pipeline", "/companies", "/funded", "/newgrad", "/method", "/system"];
const browser = await chromium.launch();
const findings = [];

for (const scheme of ["light", "dark"]) {
  for (const width of [1440, 1024]) {
    const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width, height: 900 } });
    for (const route of ROUTES) {
      const page = await ctx.newPage();
      const msgs = [];
      page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") msgs.push(`${m.type()}: ${m.text().slice(0, 220)}`); });
      page.on("pageerror", (e) => msgs.push(`pageerror: ${e.message.slice(0, 220)}`));
      const resp = await page.goto(`http://localhost:3000${route}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(500);

      const probe = await page.evaluate(() => {
        const de = document.documentElement;
        // Anything wider than its own container, and any text clipped without
        // an ellipsis affordance.
        const overflowing = [];
        for (const el of document.querySelectorAll("main *")) {
          const s = getComputedStyle(el);
          if (s.overflow !== "visible" || s.position === "fixed" || s.position === "absolute") continue;
          if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) {
            overflowing.push(`${el.tagName}.${(el.className || "").toString().slice(0, 45)} (${el.scrollWidth}>${el.clientWidth})`);
          }
        }
        // Contrast-ish sanity: any text rendered in the same colour as its background.
        const invisible = [];
        for (const el of document.querySelectorAll("main *")) {
          if (!el.textContent?.trim() || el.children.length) continue;
          const s = getComputedStyle(el);
          if (s.color === s.backgroundColor && s.backgroundColor !== "rgba(0, 0, 0, 0)") {
            invisible.push(el.tagName + "." + (el.className || "").toString().slice(0, 40));
          }
        }
        return {
          pageScrollsHorizontally: de.scrollWidth > de.clientWidth + 1,
          docScrollW: de.scrollWidth, docClientW: de.clientWidth,
          overflowing: overflowing.slice(0, 6),
          invisible: invisible.slice(0, 4),
          h1s: [...document.querySelectorAll("h1")].map((h) => h.textContent?.trim()).slice(0, 3),
        };
      });

      const name = `${route.slice(1)}--${width}--${scheme}`;
      await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: route !== "/jobs" });
      findings.push({ route, width, scheme, status: resp?.status(), ...probe, msgs });
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();

console.log("=== per-route findings ===");
for (const f of findings) {
  const flags = [];
  if (f.status !== 200) flags.push(`HTTP ${f.status}`);
  if (f.pageScrollsHorizontally) flags.push(`page scrolls horizontally (${f.docScrollW}>${f.docClientW})`);
  if (f.overflowing.length) flags.push(`overflow: ${f.overflowing.join("; ")}`);
  if (f.invisible.length) flags.push(`invisible text: ${f.invisible.join("; ")}`);
  if (f.h1s.length !== 1) flags.push(`h1 count = ${f.h1s.length}`);
  if (f.msgs.length) flags.push(`console: ${[...new Set(f.msgs)].join(" || ")}`);
  if (flags.length) console.log(`\n${f.route} @${f.width} ${f.scheme}:\n  - ${flags.join("\n  - ")}`);
}
console.log(`\n=== ${findings.length} route/width/scheme combinations checked, screenshots in ${OUT} ===`);
