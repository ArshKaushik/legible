# Phase 9 — Status, server-side

**Estimate:** 80–140K tokens · 45–70 min · three sub-phases
**Depends on:** 1e (hard), 3c, 8a · **Unlocks:** 10

## Goal

**This is the phase where the original problem is actually solved.** Mark a role applied in
Chrome, open Safari, and it is still there — because it is in `database/state.json`, not in one
browser's sandbox.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [9a](phase-9a.md) | Server action + `StatusProvider` + optimistic | 30–50K | 1e |
| [9b](phase-9b.md) | `StatusSelect`, status column, `hide actioned` | 30–50K | 9a, 8b |
| [9c](phase-9c.md) | `/pipeline` — replace the placeholder | 25–45K | 9b |

## The performance rule that shapes all three

**Do not join status into the RSC rows payload, and never call `revalidatePath`.** If a status
change revalidates, the tree re-renders and re-ships the 54KB row payload on every toggle.
Instead: the action **returns the new state**, a client provider swaps it in, and `JobsView` does
`useMemo(() => rows.map(r => ({...r, status: statusMap[r.id] ?? null})), [rows, statusMap])` —
an 860-element map, ~0.2ms.

Combined with `getRowId` and `getItemKey` from phases 3c and 7a, this means **a status change does
not reset your scroll position.** That is the acceptance test.

## What this finally fixes

The prototype keyed status by `(company + "|" + title).toLowerCase()`. Measured against the real
data: **44 collision groups covering 101 rows**, of which 57 lose their own record. Brex
`Staff Product Designer` appears three times in different cities sharing one entry. The stable
`{ats}_{job_id}` id from phase 0 fixes it.
