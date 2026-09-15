# Phase 11 — Keyboard and responsive

**Estimate:** 60–110K tokens · 35–60 min · two sub-phases
**Depends on:** 7a, 8a · **Unlocks:** —

## Goal

Work the board without a mouse, and lose nothing on a phone.

## Two gaps being closed

- **Arrow-key row navigation was specified in the original plan and never built.** Line 1760 of
  `jobs.html` is the only keydown listener in the file and it handles `Escape` only.
- **Mobile currently deletes four of twelve columns.** The `.hide-sm` class removes Seniority,
  Location, Posted and Deadline outright.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [11a](phase-11a.md) | `use-row-keyboard-nav` | 30–55K | 7a |
| [11b](phase-11b.md) | `use-is-narrow` + `RoleCardList` | 30–55K | 11a |
