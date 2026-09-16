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

- Mark the sub-phase `✅` in `initialBuildPlan/BUDGET.md`
- Update `README.md` if routes, commands, layout or any quoted figure changed — audit check 28
  enforces the figures, nothing enforces the prose
- Correct the phase's own `.md` if the spec turned out wrong
- Commit, with the gate results in the message: `typecheck 0 · lint 0 · test N/N · audit N/N`

## Report back in this shape

State plainly what is green, what was found, and what is deferred. If nothing was found, say
what you probed for — an unqualified "all good" is not a result.

> Gates: typecheck 0 · lint 0 · 76/76 · audit 12/12 · build ok
> Found: 2 medium (both fixed, logged as #24, #25), 1 minor
> Probed and clean: freeze depth, JSON round-trip, ENOENT vs corrupt
> Deferred: #29 static prerender → phase 9
> Ready for 1c.
