# Phase 3b — Cell renderers

**Depends on:** 3a · **Unlocks:** 3c
**Estimate:** 30–50K tokens · 20–35 min
**Run with:** `/model sonnet` · `/effort medium`

## Goal

Twelve cell components, composed from stock shadcn primitives and the two local ones built in
phase 0.

## Build

**`src/components/jobs/cells.tsx`**

| Cell | Renders with |
|---|---|
| Priority | `PriorityCell` (already built, phase 0) |
| Status | `StatusBadge showLabel={false}` (already built) + `Tooltip` for the name |
| Company | plain text, link to `url` |
| Role | title + `Badge variant="ghost"` "AI" when `ai === 'yes'` |
| Seniority | `sen` + a years chip; **plus a muted `titled senior` when `tsen !== sen`** |
| Location | `loc` + workplace |
| Comp | `compRange()`, `tabular-nums`, "unstated" when null |
| Platform | name + friction as **text weight**, not a chip |
| Posted | `Nd` + staleness word |
| Deadline | `deadlineLabel()` |
| Fit | number + a 3px meter bar |
| Live | nothing when `live`; strikethrough + muted when `closed`; `CircleHelp` when `unverified` |

## Two things from the design pass worth honouring

- **`live: live` renders nothing.** It is ~98% of rows, and not drawing the majority case is the
  single biggest available noise reduction.
- **Friction is text, not a chip.** Three more chips per row is where a dense table becomes noise.
  `low` muted, `medium` foreground, `high` foreground + semibold. It changes behaviour at one
  threshold, so it needs one emphasis step, not three.

## The `tsen` call

`tsen !== sen` on **exactly half the corpus — 430 of 860 rows**, and the table currently shows
only `sen`. Your own analysis is emphatic that this is the point: six of ten "Senior"-titled reqs
ask for only three to five years. One muted line surfaces the mismatch the assessment proved.

## Done means

Every cell renders against a fixture row with **all-null optional fields** without throwing.
`tsc` and `eslint` clean.

## Verify

```bash
pnpm exec vitest run src/components/jobs/cells.test.tsx
```
