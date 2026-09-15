# Phase 8 — The detail panel

**Estimate:** 90–150K tokens · 50–80 min · three sub-phases
**Depends on:** 3c · **Unlocks:** 9b (the status control lives here too)

## Goal

Click a row, get everything about that role and its company — including the **full verbatim job
description**, fetched on demand rather than shipped with the list.

## Why on demand

Descriptions are **4.77MB of the 5.85MB payload (82%)**. In App Router, props passed to a Client
Component are serialised **twice** — once into the streamed Flight payload and again into the
hydration script — so shipping them would mean ~9.5MB of HTML per load, to render 5.5KB at a
time. Today's prototype pays 4.8MB up front to show one description.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [8a](phase-8a.md) | `/api/jobs/[id]` + Sheet shell, open/close | 30–50K | 3c |
| [8b](phase-8b.md) | Role tab — 19-row list, fit breakdown, description | 30–50K | 8a |
| [8c](phase-8c.md) | Company tab — sparse fields, founders, contact | 30–50K | 8a |
