# Phase 1a — Paths and schema

**Depends on:** nothing · **Unlocks:** 1b, 1c
**Estimate:** 25–40K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort medium`

## Goal

Every path constant in one module, and a zod schema strict enough that a malformed `state.json`
fails loudly instead of resetting your progress to empty.

## Build

**`src/lib/db/paths.ts`** — the only module that knows the layout. Exports `DB_DIR`,
`HARVEST_DIR`, `STATE_PATH`, `CHANGES_PATH`, `LOCK_PATH`, `BACKUP_DIR`, `IMPORT_PENDING_PATH`.
Reads an optional `DB_DIR` env override so tests can point at a tmpdir.

**`src/lib/db/schema.ts`** — zod, `strictObject` throughout:

```ts
version: z.literal(1)
seq: z.number().int().nonnegative()        // monotonic; enables crash healing
updatedAt: ISO_TS
jobs:     z.record(JOB_ID, JobRecordSchema)   // status? applied? note? updatedAt?
moves:    z.record(/^M\d+$/, z.literal(true)) // absent = false; never store false
checks:   z.record(/^\d{4}-(0[1-9]|1[0-2])$/, z.enum(['pass','fail']))
posted:   z.record(z.string(), { at: ISO_DATE, note?: string })
myIdeas:  z.record(/^mine_[a-z0-9]+$/, {...})  // a MAP, not an array
weeks:    z.record(/^\d+$/, { shipped?: true, result?: string })
chapters: z.record(z.string(), z.record(/^\d+$/, z.literal(true)))
```

Plus `DEFAULT_STATE`, `CURRENT_VERSION`, and `src/lib/db/errors.ts` with `StateCorruptError`,
`LockTimeoutError`, `HarvestUnavailableError`.

## Three schema decisions that are load-bearing

- **`myIdeas` is a keyed map, not an array.** An array index is not a stable address, so it can't
  produce a meaningful log `ref`, and two tabs both appending produce two patches that both mean
  "append" — genuinely ambiguous, and no lock fixes it.
- **`checks` keys are `"2026-09"`, not `"Sep 2026"`.** A display label as a primary key sorts
  wrong and breaks when a formatter changes.
- **`strictObject` everywhere.** An unknown key means a typo or an un-run migration; both should
  be loud. The cost is that adding a field requires a version bump — which is the point.

## Done means

`pnpm exec tsc --noEmit` clean, and `schema.test.ts` passes:

- a fat realistic fixture round-trips `parse(JSON.parse(JSON.stringify(x)))`
- unknown top-level key → error (proves `strictObject`)
- `{}` as a job record → error (proves the non-empty refine)
- `checks: {"Sep 2026": "pass"}` → error (proves the key format)
- a bad job id with no `_` → error

## Verify

```bash
pnpm exec vitest run src/lib/db/schema.test.ts
pnpm exec tsc --noEmit
```
