# Phase 1c — Atomic writes and the two-tier lock

**Depends on:** 1a · **Unlocks:** 1d
**Estimate:** 40–60K tokens · 30–45 min
**Run with:** `/model opus` · `/effort max`

## Goal

A crash mid-write can never leave a truncated `state.json`, and two writers can never interleave.
Testable with no knowledge of what a `Patch` means, which is why it is its own sub-phase.

## Build

**`src/lib/db/atomic.ts`**

`writeFileAtomic(target, data)`:
1. tmp file in the **same directory** (so `rename` is a same-filesystem metadata op, i.e. atomic)
2. `open(tmp,'wx')` → `writeFile` → **`fh.sync()`** → `close`
3. `rename(tmp, target)`
4. best-effort directory fsync, wrapped and ignored on failure
5. on any failure `unlink(tmp)` in a `finally` and rethrow — **the target is untouched**

`appendLineDurable(target, line)`: `open(target,'a')` → single `write` of `line + '\n'` → `sync`
→ close. Cap `note` at 4,000 chars in the schema so a pasted description can't produce a log line
where a single append stops being atomic.

**`src/lib/db/lock.ts`** — two tiers, both required.

**Tier 1, a `globalThis`-pinned serial queue.** Not module-level: `next dev` gives you more than
one instance of a module (Turbopack's `rsc`/`ssr`/`app-route` layers, plus HMR re-evaluation), so
a module-level `let` would silently become several independent caches.

```ts
const QK = Symbol.for('legible.db.queue');
function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const prev = g[QK] ?? Promise.resolve();
  const next = prev.then(fn, fn);                        // run regardless of prior failure
  g[QK] = next.then(() => undefined, () => undefined);   // never leave a rejected tail
  return next;
}
```

A rejected write must not poison every subsequent write — the bug people ship with this pattern.

**Corrected while building:** the two handlers are *individually redundant*. Mutation-testing
showed that removing either one alone still does not wedge the queue (the tail normalises a
rejected `prev`; `prev.then(fn, fn)` survives a rejected tail). Only removing **both** wedges it.
Keep both regardless — each then holds on its own terms rather than by depending on the other
line — and note the tail's handler does independently prevent an unhandled rejection.

**Tier 2, an `O_EXCL` lockfile** at `database/.state.lock`, acquired *inside* the queue. Handles a
second process — the import script in another terminal, or a forgotten second `pnpm dev`.
`fs.open(LOCK_PATH,'wx')`, write `{pid, startedAt}`, fsync. On `EEXIST`: if
`process.kill(pid, 0)` throws `ESRCH` the holder is dead → log loudly, unlink, retry once; same
if mtime is older than 30s. Otherwise sleep `20ms + jitter` and retry. After 5s throw
`LockTimeoutError` **with the holder pid — do not fall through and write anyway.**

## Done means

`atomic.test.ts` and `concurrency.test.ts` pass. The critical ones:

- spy on `fs.promises.open`: after 50 writes, `STATE_PATH` was **never** opened with `w`/`w+`/`a`.
  Only `rename` mutates it.
- the tmp file's `dirname` equals the target's `dirname`
- `fh.sync()` is called before `rename`
- injected throwing `rename` → no tmp files left behind, target still the old valid content
- 200 concurrent `Promise.all` writes → 200 log lines, `seq` 1..200 with no gaps or repeats
- **fork 4 Node processes, 50 patches each, same `DB_DIR` → 200 lines, contiguous `seq`.**
  *An in-process-only mutex passes every other test and fails this one. If you write one
  concurrency test, write this one.*
- live-pid lockfile → `LockTimeoutError` after ~5s, nothing written
- dead-pid lockfile → stolen, write succeeds, warning logged
- a rejected write does not wedge the queue: the next call succeeds

## Verify

```bash
pnpm exec vitest run src/lib/db/atomic.test.ts src/lib/db/concurrency.test.ts
```
