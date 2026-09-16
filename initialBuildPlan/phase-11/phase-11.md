# Phase 11 — Keyboard (11b descoped: desktop-only)

**Estimate:** 30–55K tokens · 20–30 min · one sub-phase
**Depends on:** 7a, 8a · **Unlocks:** —

> **2026-09-16 product decision: this is a desktop-only tool.** "Decent responsiveness across
> desktop window sizes is fine to have; tablet and phone widths are explicitly out of scope."
> 11b (the mobile card list) is cut — see its own file for what that means concretely. Only 11a
> (keyboard navigation, a real desktop-usability gap, nothing to do with screen size) remains.

## Goal

Work the board without a mouse.

## The one gap being closed

- **Arrow-key row navigation was specified in the original plan and never built.** Line 1760 of
  `jobs.html` is the only keydown listener in the file and it handles `Escape` only.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [11a](phase-11a.md) | `use-row-keyboard-nav` | 30–55K | 7a |
| ~~11b~~ | ~~`use-is-narrow` + `RoleCardList`~~ — descoped, see [phase-11b.md](phase-11b.md) | — | — |
