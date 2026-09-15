# Phase 0 — Scaffold, design system, and the seven routes

**Status:** done · commits `98da970`, `a5d82a4`
**Actual cost:** ~180K tokens across two sittings (plus ~500K of planning subagents)

Phase 0 is recorded here rather than planned, because it already shipped. It is worth reading
before phase 1 — several later decisions only make sense against what happened here.

## What was built

| Area | Outcome |
|---|---|
| Scaffold | Next 16.3.5, React 19.2.8, Tailwind v4, pnpm 11.2.2 |
| Design system | shadcn preset `b1D0dxoG` — `base-mira` (Base UI), neutral, Geist, small radius |
| Data in | `scripts/import_harvest.py` → `database/harvest/`, read-only on the parent tree |
| Data read | `src/server/harvest.ts` — `globalThis` memo keyed on `buildId`, React `cache()` |
| Routes | `/system`, `/method`, `/newgrad`, `/funded`, `/companies` real; `/jobs`, `/pipeline` Empty |
| Status vocab | `src/lib/statuses.ts` (data) + `status-badge.tsx` + `priority.tsx` (presentation) |

2,164 hand-written lines across 24 files.

## The correction, and why it matters later

The first pass shipped a **bespoke paper/ink theme** ported out of the prototype HTML files, with
shadcn's semantic tokens re-pointed at it. That was not asked for. `0a–0d` reversed it.

Three things came out of that reversal that constrain later phases:

1. **shadcn is the design system — components *and* theming.** No new colour tokens, no new type
   scale, no new spacing values. There is exactly one addition beyond the preset (`--success`),
   and adding a second requires a deliberate decision.
2. **`--chart-*` is for charts only.** `chartColor` is a separate knob from `theme`, so app
   semantics keyed to chart tokens would silently repaint if someone changes it.
3. **Overriding the theme broke a component I never touched.** `--radius: 4px` made stock
   `input-group.tsx` compute `calc(var(--radius) - 5px)` to −1px.

## Three bugs found here that will recur

- **Recharts renders empty `<g>` under headless capture.** Marks animate from width 0 and a
  width-0 `Rectangle` returns `null`. Every chart needs `isAnimationActive={false}`.
- **Raw `var(--token)` passed into Recharts bypasses `@theme`** and fails *silently* when the
  token changes. Only shadcn tokens or `ChartStyle`-injected `--color-*` may reach a chart.
- **pnpm 11 renamed `onlyBuiltDependencies` → `allowBuilds`** and ignores the old key, which makes
  `pnpm dev` exit before running. Lives in `pnpm-workspace.yaml`.

## What phase 0 deliberately did NOT do

No state persistence. `/jobs` and `/pipeline` are honest `Empty` states naming what they are
blocked on — which is phase 1.
