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

### Verified against the prototype while building 1b

Line references, so none of this has to be re-derived:

| Old key | Namespace | Shape at the source | New home |
|---|---|---|---|
| per-job keys | `arsh.jobs.v1.` | one key per job, `(co+"\|"+t).toLowerCase()` | `jobs` |
| `done` | `arsh.skillgap.v1.` | `{M1: true}`, delete to clear (`dashboard.html:2678`) | `moves` |
| `checks` | `arsh.skillgap.v1.` | `{"Sep 2026": "pass"}` (`DATA.months[].m`) | `checks` |
| `done` | `arsh.social.v1.` | `{a7: {at, note}}` (`social.html:819`) | `posted` |
| `mine` | `arsh.social.v1.` | an **array** (`social.html:819`) | `myIdeas` |
| `log` | `arsh.social.v1.` | `{week: {shipped, result}}` (`social.html:1217`) | `weeks` |
| `books` | `arsh.social.v1.` | `{book: {chapter: 1}}` (`social.html:1157`) | `chapters` |

**`done` exists in two namespaces and means two different things** — moves in `skillgap`, posted
ideas in `social`. The importer must key on the FULL prefixed key. Keying on the bare name merges
your six plan ticks into your posted-idea log, and both are lost.

**Idea ids are `mine-<epoch ms>`, with a hyphen** (`social.html:1033`), not the `mine_` this plan
originally assumed. `MyIdeasSchema` accepts both so old ids carry through verbatim; do not rewrite
them, since a rewritten id is a record you can no longer match.

**A user idea's real fields are `title`, `why`, `li`** (`social.html:1034-1037`). The rest of that
literal — `pillar`, `mins`, `platform`, `source`, `closes`, `x`, `mine`, `companies` — is the same
constant for every hand-added idea, so it is render-time default and is not migrated. Report the
count rather than dropping it silently.

**`posted` and `applied` both preserve an existing date.** `social.html:824` is
`state.done[id] = state.done[id] || {at: today}` and `jobs.html:1181` does the same for `applied`;
`patch.ts` reproduces both. An importer that re-stamps `at`/`applied` to the import date would
overwrite the one fact those fields exist to record.

> **Four of the line-referenced claims above were wrong or incomplete**, each in a way that would
> have silently misfiled real progress. Checked against the prototypes rather than trusted
> (bug-report #116–#119):
>
> - **Job keys carry an `s:` prefix** — `arsh.jobs.v1.s:<co>|<title>` (`jobs.html:1066-1067`), not
>   `arsh.jobs.v1.<key>`. Without it every job key falls through to "unrecognised" and the import
>   reports success having migrated no job progress at all.
> - **`post.set` had no way to carry a date**, so importing posted ideas would have stamped the
>   import date over the day you actually posted — the exact thing this spec forbids. Added an
>   optional `at`, mirroring `job.applied` alongside `job.status`'s auto-stamp; an existing record
>   is still never rewritten.
> - **`why` is a constant**, not user input: `addIdea` writes the same sentence for every idea
>   (`social.html:1035`) and nothing edits it afterwards. Carried only when it differs, so an
>   untouched store gains no invented prose.
> - **Social `done` never holds `{at, note}`** — `setDone` writes `{at}` only. The spec was
>   repeating the prototype's own inaccurate comment at `social.html:818`.
>
> Two further notes: the applied-date preserve rule is at `jobs.html:1238`, not 1181; and a second
> `--merge` run now skips what the state already says (#120), because the export snippet tells you
> to run it in every browser profile, so re-importing is an expected path rather than a mistake.

## Done means

Dry run prints a full itemised plan and leaves `state.json` and `changes.jsonl`
**byte-identical**.

## Verify

```bash
md5 database/state.json > /tmp/a
node scripts/import-localstorage.ts ~/Downloads/ls-export-*.json
md5 database/state.json | diff - /tmp/a && echo "dry run touched nothing"
```
