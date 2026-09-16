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

> **Built as specified, with one visual fix the screenshot caught (#110):** each group is its own
> `<table>`, and the stock `Table` uses auto layout, so every group sized its columns from its own
> rows and the page read as ragged. `table-fixed` makes the header widths authoritative and the
> columns line up down the page — verified by measuring header x-positions across all six groups.
>
> The reclaimed column went to **Applied date and Note**, which are what this view is for: it
> answers "what do I owe anyone today", and the note is why you wrote it. Empty groups are
> omitted entirely rather than shown as a zero — an empty "Offer 0" heading would imply a funnel
> stage you simply have not reached, which is a different claim from "nothing here".
>
> Live-verified group order, which is the spec's own funnel requirement: `save-later → interested
> → applied → screening → offer → rejected`.

## Verify

```bash
curl -s localhost:3000/pipeline | grep -c 'ComingSoon'   # 0
```
Then look at it — and confirm the group ordering reads as a funnel.
