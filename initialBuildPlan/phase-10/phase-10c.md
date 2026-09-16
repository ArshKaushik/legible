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
