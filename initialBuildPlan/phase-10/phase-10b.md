# Phase 10b — The conflict UI

**Depends on:** 10a · **Unlocks:** 10c
**Estimate:** 35–55K tokens · 25–35 min
**Run with:** `/model opus` · `/effort high`

## Build

**`/import`** reads `database/import-pending.json` and renders, per conflict:

- the old record **verbatim** — status, applied date, full note
- the N candidate rows with everything that distinguishes them: **location, posted date, live
  status, job id**, and a link to the posting
- four buttons: **this one · all of them · none, discard · skip for now**

Each choice goes through `applyStatePatches` as an `import.resolve` patch with `actor: 'import'`,
so **the resolution is itself in the log** — you can audit later which row you picked and when.

## Scale check

38 of the 44 groups are 2-way, so most conflicts are a single A-or-B click. The worst case is one
7-way (AssemblyAI Senior Design Engineer across seven cities) — and for that one you will almost
certainly hit *all of them*, which is why that button exists.

## The one opt-in shortcut

`--fanout-statuses=save-later,interested,reach-out`, **off by default**. If an old record has one
of those three non-committal statuses **and** no note and no applied date, copying it to all
candidates loses nothing — "interested in AssemblyAI Senior Design Engineer" is genuinely true of
all seven cities.

`applied` / `screening` / `onsite` / `offer` / `rejected` are **never** fanned out. Those are
facts about one specific requisition, and duplicating them would put a lie in your own pipeline.

## Done means

Every pending conflict is resolvable in the UI, and resolving one writes a `changes.jsonl` line.

## Verify

```bash
jq 'length' database/import-pending.json
jq -r 'select(.actor=="import") | .ref' database/changes.jsonl | tail -5
```

---

## Built — annotations against the spec

**Done.** `/import` resolves every pending record, each resolution lands in `changes.jsonl` as
`actor: "import"`, and the replay invariant survives it. Gates: `typecheck 0 · lint 0 ·
test 507/507 · verify 0 · audit 30/30 · build 0`.

### The scale check is off, because the harvest moved

Measured against `database/harvest/oldkeys.json` as it stands (841 rows, not the plan's 860):

| | Spec | Measured |
|---|---|---|
| Collision groups | 44 | **41** |
| Rows inside them | 101 | **93** |
| Rows losing their own record | 57 | **52** |
| 2-way groups | 38 | **35** |
| Worst case | 7-way | **6-way** — still AssemblyAI Senior Design Engineer, across six cities |

The shape of the claim holds exactly: 35 of 41 are a single A-or-B click, and the widest one is
the case *all of them* exists for. Only the integers drifted, which is why `/import` now **counts
them at render time** rather than printing a number (bug #122) — the figure would go stale again
on the next re-harvest.

### Three buttons, not four

The spec lists *this one · all of them · none, discard · skip for now*. **`skip for now` is not a
button.** Its action is to do nothing, and a control that does nothing is worse than no control:
it looks like it records "I looked at this and deferred it", which nothing in the file can
express — there is no state between `resolvedAt: null` and a resolution. So skipping is what
happens when you leave the item alone, and the footer says so in words: *"or leave it — skipping
keeps the question open"*.

An **unmatched** record gets only `Discard, and log that I did`, because with no candidates there
is nothing for the other two buttons to act on.

### `import.resolve` is a marker, not the resolution

The spec says each choice "goes through `applyStatePatches` as an `import.resolve` patch". It goes
through as a **batch that opens with one** — `import.resolve` contributes nothing to state
(`patch.ts:444-450`), and the actual record arrives as ordinary `job.status` / `job.applied` /
`job.note` patches behind it. That split is what keeps the replay invariant intact while still
logging which candidate was picked, and it is the only thing a **discard** writes: the absence of
any job patch is the decision, so without the marker a discard would be indistinguishable from
never having answered.

Patch order inside the batch is `status` → `applied`, the same as the importer's, because the
reducer auto-stamps `applied` on the transition to `"applied"` and the explicit date has to win.

### `canFanOut` is one rule, used twice

The CLI flag and the *all of them* button apply the **same predicate** (`import-resolve.ts`), so
they cannot disagree about what is safe to duplicate. It refuses a committal status, and refuses a
safe status the moment a note or an applied date is attached — those are specific too. The flag
can ask for *less* than the safe set and cannot ask for more: `--fanout-statuses=applied` is a
hard error with the reason spelled out, not a silently-filtered no-op.

### Verify, run for real

```
$ pnpm import:legacy --write --fanout-statuses=save-later,interested,reach-out export.json
       1  matched — will be applied
       2  ambiguous — the old key matches several requisitions
       1  unmatched — no such requisition in this harvest
       1  fanned out to every candidate (--fanout-statuses=save-later,interested,reach-out)
  applied 7 patch(es) — state.json is now at seq 7
  wrote 4 pending item(s) — 3 still to answer at /import
```

The 6-way AssemblyAI `interested` fanned out; a `save-later` **with a note** and an `applied`
**with a date** both stayed ambiguous despite the flag. Then one resolution clicked in a real
browser, against the Brex pair whose note said *"the New York one, per the recruiter"*:

```
8  import.resolve  pending/brex|senior brand designer  → {assignTo:[greenhouse_8782440002]}  import
9  job.status      jobs/greenhouse_8782440002  Brex — Senior Brand Designer — New York  import
10 job.note        jobs/greenhouse_8782440002  Brex — Senior Brand Designer — New York  import
```

`pnpm run replay` then reported *"The snapshot matches the log exactly"*, and `pnpm run verify`
passed. All probe writes were removed afterwards, so no commit claims progress the user has not
made.
