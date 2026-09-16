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
