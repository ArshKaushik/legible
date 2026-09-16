# Phase 8a — Route and Sheet shell

**Depends on:** 3c · **Unlocks:** 8b, 8c
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

**`src/app/api/jobs/[id]/route.ts`** → `{ desc, fitc, pric, start, startx }`, average 5.5KB,
~~`Cache-Control: immutable` keyed on `buildId`~~. First request parses the 4.8MB map (~40–60ms)
into the `globalThis` memo; every subsequent one is a map lookup.

> **Built as `ETag` (`` `${buildId}-${id}` ``) + `Cache-Control: private, max-age=3600,
> must-revalidate`, not `immutable`.** `immutable` is only safe for content that literally cannot
> change under a fixed URL. A job requisition's description text CAN change between harvests
> (a company editing its JD) while the id — this route's whole cache key — stays the same, so
> `immutable` on a versionless URL would let a browser serve stale content forever, even past a
> hard refresh. Logged as bug-report #83.

**`src/components/jobs/role-sheet.tsx`** — stock `Sheet`, `side="right"`, width ~~`w-panel`
(520px, the one layout token kept from the old system)~~. `Tabs` for the role/company split.

> **`w-panel` does not exist.** `grep -n "panel\|spacing-rail\|w-panel" src/app/globals.css`
> shows only `--spacing-rail: 206px` — no `w-panel`/`--spacing-panel` anywhere in `src/`. The
> phase-0 record already noted `w-panel` was declared but never applied, and deleted rather than
> migrated during the shadcn purge; this spec's claim that it "survived" was wrong. Built with
> Tailwind's own `sm:max-w-lg` (512px) instead of reviving a second bespoke token. Logged as
> bug-report #82.

Sheet handles Escape, focus trap and scrim — all of which the prototype either hand-rolled or
skipped entirely.

**`<Skeleton>`** at the description's real measure while the fetch is in flight, not a spinner.

## Done means

- clicking any row opens the panel with the right title
- Escape and the scrim both close it
- description arrives and renders; the second open of the same row is instant (cached)
- the list payload still contains **no** `desc` field

## Verify

```bash
curl -s localhost:3000/api/jobs/ashby_4fbfa699-a543-49da-857c-64a2c990fd06 | jq 'keys'
curl -s localhost:3000/jobs | grep -c 'descriptionPlain\|"desc"'   # 0
```
