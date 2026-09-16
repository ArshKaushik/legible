#!/usr/bin/env node
/**
 * Desktop-only visual verification via headless Chromium — the replacement
 * for the browser extension the phase-check workflow could never connect
 * to this session (an enterprise Claude account can't complete its sign-up
 * flow). No account, no extension, no live browser needed: this launches
 * its own Chromium, points it at an already-running `pnpm dev`, and saves
 * PNGs for a human (or the next turn's Read tool) to actually look at.
 *
 * Two sizes only, per the 2026-09-16 desktop-only decision recorded in
 * `initialBuildPlan/README.md` — no phone width. 1440 is the wide case,
 * 1024 is the narrow-but-still-desktop case every `sm:`/`md:` breakpoint in
 * this app actually needs checked against.
 *
 * Usage:
 *   node scripts/screenshot.mjs                        # the 7 nav routes, light, 1440+1024
 *   node scripts/screenshot.mjs /jobs /companies        # specific routes only
 *   node scripts/screenshot.mjs --dark /jobs            # also captures dark mode
 *   node scripts/screenshot.mjs --out /tmp/foo /jobs    # custom output dir
 *
 * Requires `pnpm dev` already running on localhost:3000 — this does not
 * start or stop it, the same way the old browser-extension checks didn't.
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE_URL = process.env.SCREENSHOT_BASE_URL ?? "http://localhost:3000";
const WIDTHS = [1440, 1024];
const DEFAULT_ROUTES = [
  "/jobs",
  "/companies",
  "/funded",
  "/newgrad",
  "/pipeline",
  "/method",
  "/system",
];

const args = process.argv.slice(2);
const dark = args.includes("--dark");
const outIdx = args.indexOf("--out");
const outDir = outIdx !== -1 ? args[outIdx + 1] : join(ROOT, ".screenshots");
const routes = args.filter((a, i) => a.startsWith("/") && (outIdx === -1 || i !== outIdx + 1));
const targets = routes.length ? routes : DEFAULT_ROUTES;

mkdirSync(outDir, { recursive: true });

const slug = (route) => (route === "/" ? "root" : route.replace(/^\//, "").replace(/\//g, "-"));

const browser = await chromium.launch();
try {
  for (const scheme of dark ? ["light", "dark"] : ["light"]) {
    const context = await browser.newContext({ colorScheme: scheme });
    const page = await context.newPage();
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of targets) {
        const url = `${BASE_URL}${route}`;
        await page.goto(url, { waitUntil: "networkidle" });
        const file = join(outDir, `${slug(route)}--${width}--${scheme}.png`);
        await page.screenshot({ path: file, fullPage: true });
        console.log(`  ${file}`);
      }
    }
    await context.close();
  }
} finally {
  await browser.close();
}

console.log(`\n  ${targets.length} route(s) × ${WIDTHS.length} width(s)${dark ? " × 2 modes" : ""} → ${outDir}`);
