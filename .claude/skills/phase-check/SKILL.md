---
name: phase-check
description: Use when finishing any Legible build phase or sub-phase, before starting the next one - runs the gates, probes past them, logs defects to the bug report, and marks BUDGET.md. Also use when asked to verify the build is sound.
---

# Phase check

Run this at **every phase boundary**, unprompted. The user should never have to ask "is
everything working?" — arriving at the next phase with this undone is the failure.

## Why it is not just "run the tests"

Across phases 0–1b, **nine of twenty-eight defects were caught by a gate**. Five passed `tsc`,
`lint`, the full vitest suite and the audit, and were found only by deliberately looking. Two
were invisible to any structural assertion and needed a rendered screenshot. So the gates are
step 1 of 6, not the whole job.

See `initialBuildPlan/initial-build-plan-bug-report.md` for the record.

## 0. Before you build — claim the bugs this phase owns

Open `initialBuildPlan/initial-build-plan-bug-report.md` and read the **Open** table. Any row
whose `Owner` is this phase (or a phase already passed) is **part of this phase's definition of
done**, alongside the spec. Fixing them is not optional and not a bonus.

A deferred bug is scheduled, not forgiven. Parking one is only honest if something drags you
back — so this is that something, and **audit check 30 is the backstop**: it fails the build if
an item is still open while its owning phase is marked done in `BUDGET.md`.

Because the final phase cannot be marked done with anything left in that table, *"the plan is
finished"* and *"there are no known bugs"* are the same event. That is the contract.

If a bug genuinely cannot be fixed in its owning phase, **re-assign it forward explicitly** —
change the `Owner` token and write why in the `Why it waits` column. Silently leaving it is the
one thing check 30 exists to prevent.

## 1. Gates — report exit codes, never `&& echo ok`

```bash
pnpm exec tsc --noEmit ; echo "typecheck=$?"
pnpm lint              ; echo "lint=$?"
pnpm test              ; echo "test=$?"
pnpm run audit         ; echo "audit=$?"
pnpm build             ; echo "build=$?"   # the only gate that typechecks test files
```

`cmd | tail -3 && echo clean` prints "clean" whether or not the command failed — `tail` succeeded.
That masked two real type errors once. Print `$?`.

**`pnpm test` cannot catch a type error.** vitest strips types with esbuild rather than checking
them, so `pnpm typecheck` and `pnpm build` are not redundant with it.

## 2. Probe past the gates

Ask what this phase could break that no check would notice, then write a throwaway test for it.
Delete it if it passes, promote it to the suite if it fails. Reliable questions:

- Is a "frozen"/"immutable"/"pure" claim actually true? (`Object.freeze` is **shallow**.)
- Does a returned constant get mutated by a caller?
- Does the parser silently **drop** bad input rather than rejecting it?
- What happens on ENOENT vs corrupt vs unreadable — three different answers?
- Does it still hold across a `JSON.parse(JSON.stringify(x))` round-trip?
- Has anything been shipped that was never actually executed once?

## 3. Negative-test anything new that claims to catch problems

A check that reports `ok` when it should fail is worse than no check, because it is trusted.
For every new audit check, test or assertion: **inject the violation, confirm it fails, revert.**
Confirm the near-miss passes too, so it has no false positive.

This caught audit check 28, whose first version passed a stale README.

## 4. Verify the plan against the source

The phase specs in `initialBuildPlan/` are **drafts, not ground truth**. They have been wrong
four times about data sitting on disk: the `corpus_` id prefix, the `mine-` hyphen, an idea's
real fields, the double meaning of `done`.

Before implementing a shape the plan asserts, check it against `database/harvest/`, the
`analysis/*.html` prototypes, or the Python pipeline. Cite the line number in a comment. If the
plan is wrong, fix the plan file too.

## 5. Log every defect

Append to the table for this phase in `initialBuildPlan/initial-build-plan-bug-report.md`:

| # | Bug | Severity | How found | Status |

- **severe** — silent data loss, wrong output shipped, a command crashing
- **medium** — real defect with a workaround, or a check that does not check what it claims
- **minor** — cosmetic, docs, tooling, or self-inflicted while editing

Log **your own mistakes too**, including ones fixed within the same phase. A wrong hypothesis
that cost three rounds is worth more to a reader than a clean table. Status is `fixed`, `pinned`,
or `open` with the phase that owns it.

## 6. Close the phase

- **Sweep the Open table again.** Did this phase close any deferred item, including one you did
  not set out to fix? Move it out of Open, into its original phase's table, status `fixed`.
  Never mark a sub-phase `✅` while an item it owns is still open — check 30 will catch it, but
  finding out from the audit means the commit was already wrong.
- Mark the sub-phase `✅` in `initialBuildPlan/BUDGET.md`
- Update `README.md` if routes, commands, layout or any quoted figure changed — audit check 28
  enforces the figures, nothing enforces the prose
- Correct the phase's own `.md` if the spec turned out wrong
- Commit, with the gate results in the message: `typecheck 0 · lint 0 · test N/N · audit N/N`

## 7. Hand off the next phase

Run `pnpm run next` and **put its model and effort in your closing message, every time.** The
user must never have to open `BUDGET.md` to find out how to run you.

Give the two commands as separate lines, and say explicitly that each goes in its own message
with nothing else in it. `/model` consumes the whole rest of the message as the model name, so
`/model opus /effort max do phase 1c` searches for a model literally called
`opus /effort max do phase 1c` — a real failure that has already happened once here.

If `pnpm run next` reports open bugs the next phase owns, name them in the hand-off too. They
are part of that phase's work (step 0), not a separate errand.

## Report back in this shape

State plainly what is green, what was found, and what is deferred. If nothing was found, say
what you probed for — an unqualified "all good" is not a result. Always end with the hand-off.

> Gates: typecheck 0 · lint 0 · 76/76 · audit 13/13 · build ok
> Found: 2 medium (both fixed, logged as #24, #25), 1 minor
> Probed and clean: freeze depth, JSON round-trip, ENOENT vs corrupt
> Closed from Open: #29, which this phase owned
> Still deferred: none
>
> Next: 1c — atomic writes + two-tier lock (30–45m, 40–60K)
> Send each on its own, as its own message:
>     /model opus
>     /effort max
>     do phase 1c
