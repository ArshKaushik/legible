# Phase 5b — The filter bar

**Depends on:** 5a · **Unlocks:** 5c
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

**`src/components/jobs/filter-bar.tsx`** — 15 controls, all stock shadcn:

**Correction, found while building: it is 16, not 15.** This table omits `fresh` ("posted
within") entirely, even though `filterParsers`/`rowPasses` (5a) fully implement it and the
prototype had a real, working `Select` for it (`jobs.html` — `sel("posted", "fresh",
["7","30","90"], o => "last " + o + "d")`). Added as an 11th `Select`, using the prototype's own
preset values and label format, so every filter the data layer supports is actually reachable.

| Control | Component |
|---|---|
| free-text `q` | `Input type="search"` |
| 10 enum filters | `Select` |
| `fit ≥` | `Slider` min 0 max 95 step 5 + readout |
| `comp ≥` | `Select` (any / 120 / 150 / 180 / 220K) |
| `hide actioned` | `Checkbox` + `Label`, filled chip when on |
| resets | `Button variant="outline" size="sm"` |

Throttle the URL write: `limitUrlUpdates: { method: "throttle", timeMs: 200 }` on the slider, 300
on `q`. Reads stay synchronous; only the history write is throttled.

**`FilterBar` reads its own state from nuqs rather than taking props.** That keeps a keystroke in
the search box from re-rendering eleven Selects.

`<NuqsAdapter>` from `nuqs/adapters/next/app` goes in the root layout — easy to miss in Next 16.

## Two behaviours to get right

- **`hide actioned` must show its own state.** In the prototype the filter worked but the button
  never re-rendered, so it silently lied about whether it was on. Tooltip spells out what it
  hides (`save-later`, `applied`…`dropped`) and keeps (untouched, `interested`, `reach-out`).
- **Defaults are omitted from the URL**, so a fresh load is `/jobs`, not
  `/jobs?fit=60&live=live&fam=&…`.

## Done means

All 15 controls present including `arch` (with real labels) and `wp`; changing any one updates the
URL and the row count; the search input keeps focus and caret through five keystrokes.

## Verify

```bash
pnpm exec vitest run src/components/jobs/filter-bar.test.tsx
# and look at it: screenshot at 1440px and 1024px (desktop-only scope, see initialBuildPlan/README.md)
```
