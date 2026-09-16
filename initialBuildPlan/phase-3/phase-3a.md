# Phase 3a — Normalisation and column definitions

**Depends on:** nothing · **Unlocks:** 3b
**Estimate:** 30–50K tokens · 20–35 min
**Run with:** `/model sonnet` · `/effort medium`

## Goal

The data shaping the table needs, and the twelve `ColumnDef`s. No rendering yet.

## Build

**`src/lib/normalize.ts`** — `compRange()`, `deadlineLabel()`, `postedLabel()`, `teamLabel()`.
Most normalisation already happened in `import_harvest.py` (`postedISO`, `workplace`), so this is
display formatting only.

**`src/lib/archetypes.ts`** — the A–F map with **real labels** from
`analysis/archetype-clusters.md:9-14`: A "PD, no code expected", B "PD, prototyping expected",
C "PD, ships production code", D "Design engineer", E "AI product designer", F "Design systems".
A bare-letter filter is a fix nobody uses.

**`src/lib/columns.tsx`** — twelve `ColumnDef<JobRow>`:

```
pri(P,40) co(150) t(280) sen(130,hideSm) loc(170,hideSm) comp(100)
plat(110) days(Posted,80,hideSm) dl(Deadline,110,hideSm) fit(80) status(130) live(90)
```

Three custom accessors carried from `sortKey()`: `comp → lo ?? 0`, `days → days ?? 9999`,
`dl → dl ?? "9999-99-99"`. And `status → statusRank(...)` — pipeline order with untouched last,
which is the fix for the column that has always been a silent no-op.

`meta.hideSm` marks the four columns that hide on desktop-narrow and get **promoted** into the
card detail list in phase 11.

## The trap

**`sortDescFirst` is auto-inferred from column type.** `pri`, `fit`, `days` and `comp` all produce
numbers, so four columns would default to desc-first when only `fit` and `comp` should. Set
`sortDescFirst: false` at table level and override on exactly those two.

## Done means

`pnpm exec tsc --noEmit` clean; `COLUMNS.length === 12`; every column has an `accessorKey` or
`accessorFn` (a column without one is a type error, which is what makes the status bug
structurally unrepeatable).

## Verify

```bash
pnpm exec vitest run src/lib/normalize.test.ts
node -e "…assert 12 columns, all with accessors…"
```
