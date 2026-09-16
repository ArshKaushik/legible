# Phase 7b — Sticky header and cap removal

**Depends on:** 7a · **Unlocks:** —
**Estimate:** 25–45K tokens · 15–25 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

- `position: sticky; top: 0` on `<thead>` inside the scroll container
- **Delete the 400-row cap and its overflow note.** Virtualisation removes that bug by
  construction — there is nothing to slice.
- Scroll to top when filters change, but **preserve scroll when only sort changes**

## Done means

- header stays pinned while scrolling
- the string "Showing the first 400" appears nowhere in `src/`
- changing a sort level keeps your scroll offset
- changing a filter returns you to the top

## Verify

```bash
grep -rc "400" src/components/jobs/ | grep -v ':0'   # no row cap left
```

Then look at it: scroll halfway, add a sort level, confirm you have not been thrown to the top.
