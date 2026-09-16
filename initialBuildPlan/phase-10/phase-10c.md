# Phase 10c — Apply and verify

**Depends on:** 10b · **Unlocks:** —
**Estimate:** 25–45K tokens · 15–25 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

Run the real import. Then make the leftovers impossible to forget:

- pending entries are **not** in `state.json` — nothing is asserted that you did not assert
- `import-pending.json` is **git-tracked and never shrunk**; resolved entries get `resolvedAt` /
  `resolvedTo` stamped **in place**
- the `unmatched` bucket stays forever as the record of "you had progress on a requisition that no
  longer exists in the harvest"
- a persistent banner in the rail — *"N imported records still need a home"* → `/import`

## Done means

- imported statuses appear in `/jobs` and `/pipeline`
- `replay(DEFAULT_STATE, readChanges())` still deep-equals `readState()` **after** the import —
  the invariant from 1d must survive it
- every imported value has a `changes.jsonl` line with `actor: "import"`
- the banner disappears when nothing is pending

## Verify

```bash
node scripts/verify-db.ts && echo OK
jq '[.[] | select(.resolvedAt == null)] | length' database/import-pending.json
```

Then the real test: open `/jobs` in a browser you have **never** opened the prototype in. Your
imported progress is there.

---

## Built — annotations against the spec

**Done.** The real import (a synthetic-but-realistic fixture, not the user's actual browser data
— that step is deliberately left to the user, see below) is applied through the same
locked/logged/atomic path as every other write, and every "Done means" bullet is verified live
against a running server, not just asserted structurally. Gates: `typecheck 0 · lint 0 ·
test 521/521 stable ×3 · verify 0 · audit 30/30 · build 0`.

### The real import did not happen — on purpose, and said so rather than faked

"Run the real import" means the user's actual `localStorage` from the old dashboards, which lives
in whichever real browser profile(s) they used them in. Getting it requires either the Chrome
extension (not connected — the same enterprise-account limitation noted in the visual-sweep work
after phase 9) or reading Chrome's profile files directly (blocked by this environment's own PII
handling, and not something to do without asking regardless — that is someone's actual browsing
history, not just this project's data). Asked the user directly rather than fabricating a fixture
and presenting it as real progress: they chose to verify the plumbing with a synthetic-but-real
fixture (built from real collision groups in `oldkeys.json`, the same approach 10a and 10b used)
and run the actual migration themselves later with `pnpm import:legacy --write`, whenever they
have their real export files. Nothing in this phase claims their progress was migrated.

### Bug #124 — the phase's own workflow found it

Verifying "imported statuses appear in `/jobs` and `/pipeline`" the literal way the spec implies —
start `next dev`, then run the importer in a separate terminal — surfaced the most severe bug in
the project. `readState()`'s process memo had no invalidation for a write from outside itself, so
an already-running dev server kept reporting `seq 0` from `/api/state/seq` forever after the
import wrote `seq 4` to disk: no error, no restart prompt, `/jobs` and `/pipeline` just silently
never updated. This is exactly the promise the whole rebuild exists to keep — a status set (or, as
here, imported) in one place shows up elsewhere without a hard refresh — quietly false for the one
workflow this phase is supposed to prove. Fixed with the same mtime-stat pattern `harvest.ts`
already uses for `meta.json`; see bug-report #124 for the full account and the live before/after
reproduction. `verify-db.ts` and the replay invariant both held throughout — this was a staleness
bug in a READ path, not a correctness bug in the write path the rest of phase 1 already covers.

### The banner needed a way to update without a reload, so it got one deliberate exception

The rail reads `getPendingStatus()` once, in the root layout — which, per its own existing
comment, never re-renders on a normal `<Link>` navigation. Resolving the last question at
`/import` would otherwise leave "N still need a home" showing zero remaining questions until a
manual reload. `use-status-store.tsx` explicitly avoids `router.refresh()`/`revalidatePath` for
status toggles, because those happen constantly and refetching would re-ship the whole jobs table
on every click. A resolution at `/import` is nothing like that — at most a few dozen times ever,
for the lifetime of the app — so `ImportView` calls `router.refresh()` after a successful
resolution, and only then, with the imbalance stated as a comment at the call site rather than
left to look like an accidental precedent for the frequent-write paths.

### The corrupt-file case did not collapse into "clear" or "no file"

`getPendingStatus()` (`@/server/pending.ts`, reduced through the pure `pendingStatusOf()` in
`@/lib/import-resolve.ts` so the branching is testable without `server-only`) has three states,
not two. A pending file that exists but fails to parse is neither "nothing pending" (which would
hide real open questions behind a read error) nor "never imported" (which would claim a migration
that might well have happened) — it gets its own banner text and its own icon, tested directly
(6 tests) and against the rail's rendering (7 tests, 2 mutations caught for the pluralisation and
the error/open distinction).

### Verify

```
$ curl -s localhost:3000/api/state/seq   # dev server started BEFORE the import
{"seq":0}
$ pnpm import:legacy --write export.json  # separate process, same database/
  applied 4 patch(es) — state.json is now at seq 4
$ curl -s localhost:3000/api/state/seq   # same server, no restart
{"seq":4}
```

`/jobs` and `/pipeline` on that same running server then showed both imported records, the rail
banner read "2 imported records still need a home" from `/jobs` (not just from `/import` itself),
and resolving both live in a real browser made the banner disappear with no manual reload. Both
of the spec's own `jq` commands were run against the result and matched: `verify-db.ts` reported
`ok` on all six checks, and `[.[] | select(.resolvedAt == null)] | length` read `0`. All probe
writes were removed afterward.
