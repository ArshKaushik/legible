# Phase 1d — Read/write path and the replay invariant

**Depends on:** 1b, 1c · **Unlocks:** 1e
**Estimate:** 40–60K tokens · 35–50 min
**Run with:** `/model opus` · `/effort max`

## Goal

The snapshot becomes a cache and **the log becomes the database**. "Never silently lose progress"
stops being a promise and becomes a property you can assert.

## Build

**`src/lib/db/changes.ts`** — the `ChangeRecord` type and `buildRef()`.

```ts
type ChangeRecord = {
  seq: number            // == state.seq after this record. strictly increasing.
  ts: string
  kind: Patch['kind']
  target: string         // a CONTAINER ENTRY path: "jobs/greenhouse_6131079004"
  ref: string            // human-readable, resolved at write time
  from: unknown | null   // whole previous value. null = absent.
  to:   unknown | null   // whole new value. null = deleted.
  actor: 'ui' | 'import' | 'replay'
  pid: number
}
```

One line per record, `\n`-terminated, no wrapping array — so `tail -f | jq` works.

`buildRef()` resolves against the memoised harvest index so the log stays readable after a row
disappears: `Oscar — Product Designer, ICHRA — New York` survives as text even when the req is
gone and the lookup would now return `(missing job …)`.

**`src/lib/db/state.ts`** — `readState()`, `applyPatches()`, `checkIntegrity()`.

Write sequence, all inside `withLock`:

```
1. read fresh from disk (ignore memo)
2. next = patches.reduce(applyPatch)      // pure
3. next.seq += patches.length
4. VALIDATE next against the schema        // refuse to persist garbage we produced
5. backup current → .backups/ (rotate 10)
6. appendLineDurable(changes.jsonl)        // LOG FIRST
7. writeFileAtomic(state.json)
8. memo.set(next)                          // read-your-writes
```

Step 4 is the underrated one: validate on the way **out** as well as in.

**The read path, and the one hole that loses progress:**

```ts
catch (e) {
  if (isENOENT(e)) return DEFAULT_STATE;   // first run. the ONLY legal empty.
  throw e;                                  // EACCES, EISDIR, EIO -> loud
}
```

The old code does `catch { return DEFAULT }` in four places, which turns one bad byte into zero
progress — and then the next write persists the emptiness.

`checkIntegrity()` runs once per process:
- `maxLogSeq === state.seq` → fine
- `maxLogSeq > state.seq` → crashed between append and rename. Replay the tail (each record
  carries its full `to`), heal, write. **Automatic. This is the payoff for log-before-snapshot.**
- `maxLogSeq < state.seq` → log truncated or hand-edited. Refuse to write, throw.

## Done means

- **`replay(DEFAULT_STATE, readChanges())` deep-equals `readState()`** after 500 randomised
  patches, including `seq` and `updatedAt`. *This is the best test in the suite.*
- delete `state.json`, run `scripts/replay.ts --write` → full recovery
- truncate the last 50 log lines → replay produces state as of `seq = n-50`, and
  `checkIntegrity()` **refuses to write**
- missing file → `DEFAULT_STATE`, no throw
- truncated JSON → `StateCorruptError`, and the file is **byte-identical** afterwards
- `chmod 000` → throws, and is **not** a `StateCorruptError` (different recovery)
- `applyPatches` on a corrupt `state.json` throws and appends **nothing**

## Verify

```bash
pnpm exec vitest run src/lib/db/
node scripts/replay.ts            # dry run, prints the reconstructed state
```
