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
