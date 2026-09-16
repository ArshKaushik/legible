# Phase 13b — Accessibility, dark mode, and looking at it

**Depends on:** 13a · **Unlocks:** —
**Estimate:** 20–40K tokens · 10–20 min
**Run with:** `/model sonnet` · `/effort high`

## Dark mode — DONE before phase 1

Handled ahead of the phases. Recorded here because the findings constrain later work.

- **`ThemeProvider` is wired** with `attribute="class" defaultTheme="system" enableSystem`, and a
  three-state toggle (System / Light / Dark) sits in the rail footer.
- **It fixed a live bug, not a hypothetical one.** `ui/sonner.tsx` calls `useTheme()` and falls
  back to `"system"`; with no provider mounted, Sonner followed `prefers-color-scheme` while the
  app was pinned light — so on a machine in dark mode, toasts rendered dark on a light page.
- **The priority ramp was genuinely broken in dark, and the first fix was wrong.** It mixed two
  mechanisms: ranks 1–2 were alpha steps of `--primary` while rank 3 was `--muted`. `--primary`
  inverts between modes and `--muted` does not, so the ramp could not stay proportional. Measured
  in sRGB: rank2 49 vs rank3 42, a 7-point gap. Now every filled rank is an alpha step of one
  token (`/20`, `/10`), giving even ~21-point steps in **both** modes with no `dark:` override.
- **`VOID` was fine, and the prediction was backwards.** `opacity-70` on `--muted-foreground`
  composites to ~0.539 on the dark ground versus ~0.689 on white — it is weaker in *light*.

**Method note for future checks:** compositing happens in **sRGB, not perceptual space**. An
oklch lightness mix predicted the wrong answer here and sent the first fix in the wrong
direction. Sample the rendered pixels.

**Still to do in this sub-phase:** the greyscale claim needs re-testing now that more chips render in more contexts. `/system`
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

Screenshots of all seven routes at two desktop sizes (1440px and 1024px), **in both modes**,
looked at — not just asserted.

> Originally `1440px and 390px` (a phone width). Changed per the 2026-09-16 desktop-only
> decision — this tool doesn't need a phone-width verification pass, but it does need more than
> one desktop size checked, which the original pairing never actually covered.

## Verify

```bash
pnpm run audit
# then the screenshot sweep (Playwright, 1440px and 1024px), and actually open them
```

---

## Built — annotations against the spec

**Done**, with two findings left open on purpose rather than fixed (see below). This phase found
more real defects than any other single one — eleven, logged as #131–#141 — almost all invisible
to `typecheck`/`lint`/`test`/`audit`/`build`, because none of them render a page, drive a
keyboard, or ask what a screen reader would say. Gates: `typecheck 0 · lint 0 (4 known
incompatible-library warnings) · test 594/594 stable ×3 · verify 0 · audit 13/13 · build 0`.

### "VOID was fine" — it was not, and the spec's own method note explains why

The spec's dark-mode section (written before this phase ran) concluded `opacity-70` on `VOID`
composited to ~0.539 on dark vs ~0.689 on white and called it "fine," backwards from what it
predicted. That number is an ALPHA COMPOSITE, not a contrast RATIO against a specific background —
axe measured the real thing directly and found `opacity-70` dragging "rejected" (destructive-on-
tint) from an already-marginal 4.00:1 down to 3.15:1, and "dropped" (`--muted-foreground`) from
4.34:1 down to 2.71:1. The spec's OWN method note two lines above is the exact diagnosis: "sample
the rendered pixels" — a composited alpha value is not a WCAG ratio, and the earlier check computed
the wrong number rather than the wrong direction of a right one. `opacity-70` is gone; it was never
one of the five documented channels on `/system`'s own "signal budget" table to begin with.

### The greyscale re-test, done — no defect, worth recording as a pass

The "still to do" line asked to re-check the greyscale panel with real table rows behind it now
that more chips render in more contexts. Re-verified live in both modes: all ten statuses stay
distinguishable with colour removed, in both the coloured and greyscale columns, in light and dark.
No change needed — the claim holds.

### Two genuinely new requirements the spec named, that nothing had built yet

"Every chart has a table view behind a disclosure" and axe/keyboard/forced-colors verification are
listed as bullets, but nothing in the codebase before this phase implemented ANY of them —
`@axe-core/playwright` did not exist as a dependency, `Figure` had no `tableView` concept, and no
chart had a text alternative at all. These are built now: `Figure` gained an optional `tableView`
prop (a native `<details>`/`<summary>`, collapsed by default), used by both `FitHistogram` and the
shared `PlatformBarsTable` (extracted specifically because `/method` and `/system` each render the
same chart through their own separate `<Figure>` call — fixing only one was bug #136).

### Two findings closed with a decision, not a fix — audit check 30 does not apply to either

Both are documented in the bug report rather than the `## Open` table, because there is no future
phase to defer them to and "investigated, deliberately not changed" is a different thing from
"deferred":

- **#133** — `--muted-foreground` (4.34:1) and the `destructive` tint recipe (4.00:1) are both
  shadcn PRESET characteristics, used identically everywhere in the app, both just under the
  4.5:1 AA-body line. Fixing them means overriding the preset — the boundary audit check 21
  exists to hold. Left open, on purpose, on `/system` specifically (where they are demonstrated
  directly via generic token/variant swatches, not through any project-specific styling).
- **#140** — Base UI's `nativeButton` warning on five `Button`-as-`Link` call sites. The
  suggested fix (`nativeButton={false}`) was applied, then reverted after an EXISTING, correct
  test failed: it changes the rendered anchor's accessible role from the correct implicit `link`
  to an explicit `button`, for elements that are genuine navigational links. The dev-console
  warning is real but harmless; the suggested fix would have been a real regression.

### Verify — live

```
axe (7 routes): jobs/pipeline/newgrad/funded/companies/method clean; system has #133's 2 tokens
keyboard traversal (30 tabs x 7 routes): 0 real focus-ring gaps after the chart-surface fix
  (only <nextjs-portal>, Next's own dev overlay, and end-of-tab-order body — both expected)
forced-colors: active — /jobs and /system rendered, all badges bordered, glyphs/dashed
  borders/strikethrough all survive
prefers-reduced-motion: reduce — Sheet's 0.2s transition measured at 0.00001s
screenshots: 7 routes x 2 widths x 2 modes = 28, all looked at directly
```
