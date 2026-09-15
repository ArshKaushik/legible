# Phase 13b — Accessibility, dark mode, and looking at it

**Depends on:** 13a · **Unlocks:** —
**Estimate:** 20–40K tokens · 10–20 min

## The two things phase 0 left open

**1. Dark mode has never been looked at.** The shadcn preset ships a `.dark` block, so dark mode
now *exists* where the bespoke theme explicitly forbade it — but no toggle is wired and not one
dark screen has been rendered. Two specific things to check, both flagged by the design pass:

- priority rank 2's `bg-primary/12` against `--card` in dark — it may be invisible; bump to `/18`
  if so
- the `VOID` strikethrough's `opacity-70` against a dark ground

Decide whether to wire a toggle (`next-themes` is already a dependency) or pin light. Either is
fine; leaving it unexamined is not.

**2. The greyscale claim needs re-testing** now that more chips render in more contexts. `/system`
already has the side-by-side panel — check it again with real table rows behind it.

## Accessibility pass

- keyboard-only traversal of every route
- focus ring visible on every control
- axe clean on all seven routes
- every chart has a table view behind a disclosure
- `prefers-reduced-motion` honoured
- **forced-colors / Windows HCM**: glyphs survive (lucide uses `currentColor`), `border-dashed`
  survives (border-*style* is not overridden), `line-through` survives, and the
  `forced-colors:border-[CanvasText]` added to `badge.tsx` keeps filled badges from becoming
  unbordered blobs

## Done means

Screenshots of all seven routes at 1440px and 390px, **in both modes**, looked at — not just
asserted.

## Verify

```bash
pnpm run audit
# then the screenshot sweep, and actually open them
```
