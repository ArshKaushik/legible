# Phase 1e — Barrel, server action, and the predev gate

**Depends on:** 1d · **Unlocks:** phase 9
**Estimate:** 20–35K tokens · 20–30 min
**Run with:** `/model opus` · `/effort medium`

## Goal

One public surface, one mutation entry point, and a check that fires at `pnpm dev` rather than at
the first click.

## Build

**`src/lib/db.ts`** — re-exports only:

```ts
export { readState, checkIntegrity, applyPatches } from './db/state';
export { readChanges } from './db/changes';
export type { AppState, JobRecord, Patch, ChangeRecord } from './db/schema';
export { applyPatch } from './db/patch';   // pure — safe to import from a client component
export { StateCorruptError, LockTimeoutError } from './db/errors';
```

Exporting the pure `applyPatch` is what lets the client run the **identical reducer** for
`useOptimistic`, so optimistic and actual UI cannot drift.

**`src/app/_actions/state.ts`** — exactly ONE action. A second one is a second read-modify-write
path, which is a second place to forget the lock.

```ts
export async function applyStatePatches(input: unknown): Promise<ActionResult>
type ActionResult =
  | { ok: true; state: AppState }
  | { ok: false; code: 'invalid'|'corrupt'|'locked'|'io'; message: string; issues?: unknown }
```

Four deliberate choices: zod-validate the input even on localhost (a Server Action is a real HTTP
POST, and this catches your own client bugs loudly); return typed results rather than throwing
(Next serialises thrown server errors to an opaque digest in production); batch by default
(`Patch[]`); and **no `revalidatePath`** — return the new state instead, or every status toggle
re-ships the row payload.

**`scripts/verify-db.ts`**, wired as `"predev"`: schema-parses `state.json`, runs
`checkIntegrity()`, runs the replay invariant, asserts `oldkeys.json` matches the current
`jobs.json` ids, asserts harvest id uniqueness. Non-zero exit on any failure.

## Also here

`app/error.tsx` renders a real error screen for `StateCorruptError` — the zod issue list, the
`.backups/` path, and the exact replay command. Not a fallback UI that hides the problem.

## Done means

```bash
pnpm dev            # predev runs and passes
pnpm exec tsc --noEmit
```
Calling the action from a scratch client component writes `state.json` **and** appends to
`changes.jsonl`, and `git status` shows both changed.

## Verify

```bash
node scripts/verify-db.ts && echo OK
cat database/changes.jsonl | tail -3 | jq .
```
