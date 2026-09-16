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
