# Phase 10a — Export and import, dry run

**Depends on:** 9b · **Unlocks:** 10b
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model opus` · `/effort high`

## Build

**The console snippet** — enumerates `localStorage`, filters
`/^arsh\.(jobs|skillgap|social)\.v1\./`, dumps **raw strings** (never parsed, so a corrupt value
is preserved for inspection rather than dropped), and downloads a JSON file named after the page.

Two things that will silently cost two-thirds of the data if missed, and the snippet must warn
about both:
1. **Old job state is one key per job, not one blob.** `getItem('arsh.jobs.v1.jobs')` is `null`.
2. **`file://` localStorage partitioning is browser-specific.** Chrome has historically shared one
   bucket across local files; Safari partitions per file. **Run it in all three HTML files, in
   every browser profile you have used**, and feed every export to the import script.

**`scripts/import-localstorage.ts`** — **dry run by default**, `--write` required.

- refuses to run over existing progress (`seq > 0`) without `--merge`
- merges N export files; **if the same key has different values across exports, that is a
  conflict** — report it, treat as ambiguous, do not pick
- maps the seven old key families into the new state shape (`checks` labels → `"2026-09"`;
  `mine` array → keyed map; `chapters` value `1` → `true`)
- buckets jobs into **matched / unmatched / ambiguous** via `oldkeys.json`
- drops trivially-empty records (`{}`, `{status:""}`) with a count — the old code wrote a record
  on every `onchange`, including clearing a note
- anything unrecognised goes in the report, **never dropped silently**

Applies through the **same** locked/logged/atomic `applyPatches` path with `actor: 'import'`. The
import is not a special case.

## Done means

Dry run prints a full itemised plan and leaves `state.json` and `changes.jsonl`
**byte-identical**.

## Verify

```bash
md5 database/state.json > /tmp/a
node scripts/import-localstorage.ts ~/Downloads/ls-export-*.json
md5 database/state.json | diff - /tmp/a && echo "dry run touched nothing"
```
