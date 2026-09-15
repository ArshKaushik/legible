# Phase 2 — Static views

**Status:** done, absorbed into phase 0d · no sub-phases

The original plan had `/newgrad`, `/funded` and `/companies` as phase 2. They were pulled forward
into **0d**, because five nav links were 404-ing and three of them were pure server-rendered reads
of data already sitting in `database/harvest/` — no new plumbing needed.

## What shipped

| Route | Source | Shape |
|---|---|---|
| `/newgrad` | `newgrad.json`, 9 rows | Cards with verbatim eligibility text and a per-company eligibility icon |
| `/funded` | `funded.json`, 54 rows | Two blocks — 40 with no design role (the cold-approach list), 14 already hiring |
| `/companies` | `companies.json`, 304 rows | Stock `Table` in an RSC, sorted by role count, deep/light tier badge |

All three are Server Components shipping **zero client JS**, and they exercise the sparse-field
and `teamLabel` paths against real data — which was the reason to do them early.

## Why this folder still exists

So the numbering matches the plan and the other phase folders. Nothing to run here.
