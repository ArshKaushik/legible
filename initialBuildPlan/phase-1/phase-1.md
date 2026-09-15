# Phase 1 — The data layer

**Estimate:** 150–250K tokens · 2–3h · five sub-phases
**Unlocks:** phase 9 (the whole point), and every phase that persists anything

This is the phase that actually fixes the problem the rebuild exists for. Everything else is
presentation.

## Goal

A `database/` folder holding your truth, written atomically, logged append-only, safe against two
browser tabs and two processes, and reconstructable if the snapshot is ever lost.

## Module map

```
src/lib/db.ts          barrel — the public surface, re-exports only
src/lib/db/
  paths.ts             the ONLY module that knows the folder layout
  schema.ts            zod schemas, DEFAULT_STATE, CURRENT_VERSION
  patch.ts             PURE. Patch union + applyPatch() + setPath(). No fs, no clock.
  atomic.ts            writeFileAtomic()  appendLineDurable()
  lock.ts              withLock() — globalThis queue + O_EXCL lockfile
  changes.ts           ChangeRecord, appendChange(), buildRef()
  state.ts             readState(), applyPatches(), checkIntegrity()
  migrate.ts           v0 → v1
src/app/_actions/state.ts   'use server' — the single mutation entry point
scripts/verify-db.ts        wired as `predev`
```

## Why the split lands where it does

`patch.ts` is pure on purpose — no `fs`, no clock, no randomness — because that is where every
semantic bug will live, and because the client imports the same reducer for optimistic updates.
The client and server then cannot diverge. That purity is the seam between **1b** and **1c**.

**1c** is separated from **1d** because atomicity and locking are testable with no knowledge of
what a `Patch` means, and because the cross-process lock test is the single most valuable test in
the suite — an in-process-only mutex passes every other test and fails that one.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [1a](phase-1a.md) | Paths, zod schema, `DEFAULT_STATE` | 25–40K | — |
| [1b](phase-1b.md) | `patch.ts` — the pure reducer | 30–50K | 1a |
| [1c](phase-1c.md) | Atomic writes + the two-tier lock | 40–60K | 1a |
| [1d](phase-1d.md) | Read/write path, `changes.jsonl`, replay invariant | 40–60K | 1b, 1c |
| [1e](phase-1e.md) | Barrel, server action, `verify-db` predev | 20–35K | 1d |

## The three rules that make this work

1. **All patches carry absolute values, never toggles.** `{kind:'move.set', id:'M1', done:true}`,
   never `move.toggle`. Toggles are not idempotent, so two concurrent ones serialise into the
   wrong answer. This removes most of the concurrency problem before the lock runs.
2. **`target` addresses a container entry, not a leaf field** — `jobs/<id>`, not
   `jobs/<id>/status`. Every path is depth ≤ 3 and every change is "set this whole entry". That
   is what makes replay a ten-line function.
3. **ENOENT returns the default; every other read error throws.** Conflating "file missing" with
   "file unreadable" is the one hole through which progress silently resets — and the old code
   does exactly that in four places.

## Risks

- **`next dev` gives you more than one instance of a module.** Turbopack compiles server code into
  separate `rsc`/`ssr`/`app-route` layers and HMR re-evaluates on edit, so a module-level `let`
  is not one mutex. Pin to `globalThis` under `Symbol.for()`.
- **Do not add conflict detection.** Last-writer-wins on the same field is correct for one person
  with two tabs. A conflict dialog for "you clicked two things fast" is worse than the conflict.
- Consider one design subagent before 1c if the lock semantics feel uncertain. Budget +60–130K.
