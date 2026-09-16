# Phase 9c — The pipeline view

**Depends on:** 9b · **Unlocks:** —
**Estimate:** 25–45K tokens · 15–25 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

Replace the `ComingSoon` placeholder at `/pipeline` with roles grouped by status, in `STATUSES`
order — which is pipeline order, not alphabetical.

**Status is the group header** (full `StatusBadge` + count), so **drop the status column from the
rows entirely.** That reclaims a column and removes redundant glyphs — the group already says it.

An `Empty` state when nothing is tracked yet, pointing at `/jobs`.

## Done means

- a role marked `applied` appears under Applied, with a count in the header
- groups render in pipeline order, not alphabetical
- the placeholder is gone and `/pipeline` shows real data
- untouched roles do not appear at all

## Verify

```bash
curl -s localhost:3000/pipeline | grep -c 'ComingSoon'   # 0
```
Then look at it — and confirm the group ordering reads as a funnel.
