# Phase 10 — Migration

**Estimate:** 90–150K tokens · 50–80 min · three sub-phases
**Depends on:** 9b · **Unlocks:** —

## Goal

Carry your existing progress out of the prototype's `localStorage` and into `database/state.json`
without silently misfiling any of it.

## The problem this has to solve honestly

The old job key was `(company + "|" + title).toLowerCase()`. Measured: **44 collision groups
covering 101 rows.** And `company + title + location` is **also** not unique — Meta has three
same-city, same-title `product designer` rows. **No heuristic can disambiguate these.** Guessing
would assign an `applied` status to a requisition you never applied to, which is worse than
asking.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [10a](phase-10a.md) | Console export snippet + import script (dry run) | 30–50K | 9b |
| [10b](phase-10b.md) | `/import` conflict UI | 35–55K | 10a |
| [10c](phase-10c.md) | Apply, verify, and the permanent record | 25–45K | 10b |

## Already in place

`import_harvest.py` emits **`oldkeys.json`** — legacy key → `[id]` — computed in Python rather
than re-deriving the old JS normalisation in TypeScript. The 44-way ambiguity is therefore *data
you can `jq`*, not logic buried in a script.
