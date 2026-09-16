# Phase 11a — Keyboard navigation

**Depends on:** 7a · **Unlocks:** 11b
**Estimate:** 30–55K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort high`

## Build

**`src/lib/use-row-keyboard-nav.ts`** — `activeIndex` state, `onKeyDown` on the scroll container,
roving `tabIndex` (`active ? 0 : -1`), `aria-selected` on rows, `<table role="grid">`.

| Key | Action |
|---|---|
| `↑` `↓` / `k` `j` | move |
| `Home` `End` | first / last |
| `PageUp` `PageDown` | viewport jump |
| `Enter` `Space` | open the panel |
| `Escape` | close |
| `/` | focus search |

## The virtualisation-specific trap

Order matters. The target row **may not be mounted yet**, so:

```ts
virtualizer.scrollToIndex(next, { align: "auto" })
requestAnimationFrame(() => rowRef.current?.focus())
```

Scroll first, focus in a `rAF`. Focusing before the row exists silently does nothing.

## Done means

- full keyboard traversal of 860 rows with no mouse
- focus ring visible on the active row
- `/` focuses search from anywhere in the table
- the panel opens on Enter and closes on Escape, returning focus to the row

## Verify

```bash
pnpm exec vitest run src/lib/use-row-keyboard-nav.test.ts
```
Then unplug the mouse and use the board for a minute.

---

## Built — annotations against the spec

**Done.** `src/lib/use-row-keyboard-nav.ts` owns `activeIndex` and every key binding the table
lists; `jobs-table.tsx` wires it to the real virtualizer, the DOM, and the sheet. Gates:
`typecheck 0 · lint 0 (4 known incompatible-library warnings) · test 550/550 stable ×3 · verify 0 ·
audit 30/30 · build 0`.

### The prototype had exactly one keyboard binding, and it was global

`jobs.html:1758` is the entirety of the old keyboard story: `document.addEventListener("keydown",
e => e.key === "Escape" && closePanel())`. No row concept, no arrows, nothing scoped to the table.
Everything in the spec's own table beyond Escape — `↑`/`↓`, `j`/`k`, Home/End, PageUp/PageDown,
Enter/Space, `/` — is genuinely new, which the spec already says ("specified in the prototype's
comments and never built") but is worth restating precisely: there were no comments describing
this either, only the one binding above and bug-report item #6's own note that arrow-key nav was
"specified, never built."

### `role="grid"` is load-bearing, not decorative

Every row and cell in this table is `display: flex`/`grid` — the virtualisation override 7a's own
doc comment explains at length. A browser drops a `<tr>`/`<td>`'s **implicit** ARIA table-part role
the instant its CSS `display` stops being a table value, which every row and cell here already is.
Without explicit `role="grid"`/`"row"`/`"gridcell"`/`"columnheader"`/`"rowgroup"`, the entire board
would present to a screen reader as an unstructured pile of `div`s despite the semantic
`<table>`/`<tr>`/`<td>` tags still being right there in the markup. This was not mentioned in the
spec at all — it is a direct, unavoidable consequence of a decision phase 7a made for a different
reason (virtualised absolute positioning), surfaced only by checking what CSS `display` does to
implicit roles rather than assuming the semantic tags were enough.

### State adjustments happen during render, not in an effect

`activeIndex` needs two corrections: clamped when a narrower filter shrinks `rowCount` under it,
reset to 0 when `resetOn` (the same "a different question was asked" signal `resetScrollOn`
already is) changes identity. Both are React's own documented "adjusting state when a prop
changes" pattern — a conditional `setState` call during the render body, comparing against a
`useState`-held previous value — rather than a `useEffect`. An effect version passed `tsc` and
`lint` and would have looked identical in a screenshot; it fires ONE RENDER LATE, which would
paint the roving tabindex on a row that no longer exists in a narrower filter for one frame before
correcting itself. `react-hooks/set-state-in-effect` caught the first draft outright — it is a real
lint rule in this toolchain, not a hypothetical.

### One layer NOT tested at the component level, and why

`use-row-keyboard-nav.test.ts` proves the DECISION logic (22 tests, 3 of 4 attempted mutations
caught — the fourth, an off-by-one at a call site, survived only because `moveTo`'s own internal
clamp catches it too, which is defence in depth working as intended, not a gap) against a mocked
`scrollToIndex`. `jobs-table.test.tsx` adds the DOM integration (13 tests) against a REAL
`useVirtualizer` instance, with one deliberate exception: it does not assert that pressing `End`
actually mounts the far-away target row in the DOM. jsdom has no scroll physics (bug #81,
unchanged by this phase) — `scrollToIndex` sets `scrollTop`, and jsdom never fires the `scroll`
event that would make the virtualizer recompute its visible range, so nothing renders even though
a real browser does this correctly. Verified live instead (below).

### Verify — live, keyboard only, both directions of the trap

```
focused row0 tabindex: 0
active row after 5x ArrowDown: 5      (aria-selected true; row 0's now false)
after 'k': 4
active row after End: 599             (600 of 841 roles pass the DEFAULT filters — not a bug, see #125)
active row after Home: 0
active row after PageDown: 22
sheet open after Enter: 1
sheet open after Escape: 0            (focus returns to a <tr>)
active element after '/': job-search
console errors: none
```

A screenshot at the focused row, both light and dark, shows a clear ring (`ring-inset`, the same
convention the Priority pill established for exactly this reason — a non-inset ring on an
absolutely-positioned row would draw outside the box). Full dark-mode/forced-colors verification
of the focus ring specifically is 13b's own scope, not repeated here.
