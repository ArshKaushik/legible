# Legible — initial build plan

The full plan lives at `~/.claude/plans/i-interacted-with-the-hazy-frog.md`. This folder breaks
it into pieces small enough to run one at a time, so a single sitting never has to finish a whole
phase.

**How to use it.** Pick one sub-phase file and say "do phase 3b". Each file is self-contained —
it names its own inputs, its own done-condition and its own verification, so it can be executed
cold without re-reading the whole plan.

## Scope

**Desktop-only, as of 2026-09-16.** Decent behaviour across different desktop window sizes is
worth having; tablet and phone widths are explicitly out of scope — no mobile card layouts, no
touch-target sizing pass, no narrow-viewport verification. This cut phase 11b entirely (see
`phase-11/phase-11b.md`) and changed every remaining screenshot-verification step from
`{1440px, 390px}` to two desktop sizes. If a future spec snippet mentions a phone width or a
`narrow`/mobile branch, that's leftover from before this decision — flag it rather than build it.

## Layout

```
initialBuildPlan/
├── README.md              this file
├── BUDGET.md              time / tokens / model / effort for every phase and sub-phase
├── phase-0.md             DONE — scaffold, design system, the 5 routes
└── phase-N/
    ├── phase-N.md         the whole phase: goal, seams, order, risks
    └── phase-Na.md …      one sub-phase each, independently runnable
```

See **[BUDGET.md](BUDGET.md)** for per-sub-phase time, token, model and effort estimates.

## Status

| Phase | What it is | Sub-phases | Est. tokens | Status |
|---|---|---|---|---|
| 0 | Scaffold, shadcn preset, 7 routes | — | ~180K spent | **done** |
| 1 | Data layer — the actual fix | 1a–1e | 150–250K | not started |
| 2 | Static views | — | — | **done in 0d** |
| 3 | Table, plain | 3a–3c | 80–140K | not started |
| 4 | Sorting | 4a–4b | 60–100K | not started |
| 5 | Filters + URL state | 5a–5c | 80–130K | not started |
| 6 | Search | 6a–6b | 50–90K | not started |
| 7 | Virtualisation | 7a–7b | 50–90K | not started |
| 8 | Detail panel | 8a–8c | 90–150K | not started |
| 9 | Status, server-side | 9a–9c | 80–140K | not started |
| 10 | Migration | 10a–10c | 90–150K | not started |
| 11 | Keyboard (11b descoped — desktop-only, see phase-11/phase-11b.md) | 11a | 30–55K | not started |
| 12 | Fit histogram | 12a–12b | 30–60K | not started |
| 13 | Design audit | 13a–13b | 40–80K | not started (dark mode already done) |

## The short path

If usage is tight, **phases 1 and 9 are the spine**. Together they are the point where you can
mark a role applied in Chrome, open Safari, and it is still there — which is the entire reason
this rebuild exists. Phases 3–8 make the board pleasant; 9 makes it useful.

Minimum viable: `1a → 1b → 1c → 1d → 1e → 3a → 3b → 3c → 9a → 9b`.

## Conventions every sub-phase follows

- **Done means** is verifiable by a command, never by opinion.
- **Verify** includes looking at a screenshot where anything visual changed. Structural asserts
  passed for three rounds in phase 0 while a chart rendered nothing. `pnpm run screenshot`
  captures; `pnpm run sweep` asserts (console errors, hydration mismatches, overflow, focus
  rings) across every route at both desktop widths in both colour modes.
- Run `pnpm exec tsc --noEmit` and `pnpm exec eslint src` before calling a sub-phase done.
- Run `graphify update .` after, per `CLAUDE.md`.
- Commit per sub-phase, so any one is revertible on its own.
