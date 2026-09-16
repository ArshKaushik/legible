# Phase 9b — The status control

**Depends on:** 9a, 8b · **Unlocks:** 9c
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort high`

## Build

**`src/components/jobs/status-select.tsx`** — stock `Select`, seeded with `—` plus all nine
labels from `STATUSES`. On change: write status, **stamp `applied` date if transitioning to
`applied` and no date exists**, then update.

Render `<Icon /> <span>{label}</span>` in the items — **not a nested `<StatusBadge>`**. A
`SelectItem` is already a row with `focus:bg-accent`; a solid `default` chip inside a highlighted
row double-encodes and `bg-primary` fights `bg-accent`. Only the trigger renders the real badge.

Split with `SelectGroup` on `statusIsOpen` — **"Needs you" / "Actioned"** — which surfaces the
semantics `hide actioned` depends on. This is also where the ten-glyph vocabulary gets *learned*:
the picker is the one place icon and label are guaranteed adjacent, so it teaches the shapes the
table then uses bare.

**Wire the status column** (already sortable via `statusRank` from 3a) and the notes textarea from
8b. **Wire `hide actioned`** — hides `save-later`, `applied`…`dropped`; keeps untouched,
`interested`, `reach-out`.

## Done means — the acceptance test for the whole rebuild

1. Set a status in Chrome
2. Open `localhost:3000/jobs` in **Safari**
3. **It is there**
4. `database/state.json` contains it and `changes.jsonl` has a matching line

Plus:
- marking one Brex `Staff Product Designer` applied leaves the **other two untouched** (the
  44-collision fix)
- a status change **does not reset table scroll**
- sorting by Status actually reorders

## Verify

```bash
# after setting one status in the browser:
jq '.jobs' database/state.json
jq -r '.ref' database/changes.jsonl | tail -1
```
