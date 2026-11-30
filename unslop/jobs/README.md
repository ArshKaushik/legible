# Unslop: `/jobs`

**Date:** 2026-11-25 · **Mode:** polish (light slop) · **Accent:** black (`--primary`), so
`globals.css` and the audit's one-addition rule stay untouched · **Commit:** `45706c3`

| Before | After |
|---|---|
| ![before, light](screenshots/before-light.png) | ![after, light](screenshots/after-light.png) |
| ![before, dark](screenshots/before-dark.png) | ![after, dark](screenshots/after-dark.png) |

Video: [story.mp4](story.mp4) (square) · [story-wide.mp4](story-wide.mp4) (16:9)

## Audit

No gradients, glows, emoji, hype copy or looping motion. What was there:

1. Uppercase tracked labels: rail `WORK / RESEARCH / REFERENCE`, chart `FIT SCORE DISTRIBUTION`
2. Filter labels in lowercase (`search`, `family`) beside a capitalised `AI-facing`
3. Placeholder `title, company, description…`
4. `comp ≥` showed `0` where every other select shows `any`
5. Off-grid spacing: rail label gap 6px, banner padding 10px, nav rows 28px; two hairlines
   stacked under the filters
6. Filters and histogram took ~610 of 900px; the table showed 4½ rows
7. Histogram bars in full black (white in dark), the loudest ink on screen; the cut unmarked
8. Solid black `P` badge on every row at the top
9. `Status` header truncated to `Stat…`
10. Sort and filter chips as pills against a 7px radius everywhere else
11. Pure grey, Geist, no accent: the template look

## Direction

- **Product:** a personal job board that scores every public design role against your profile
- **Character:** exact, unhurried, a little editorial
- **World:** a ruled ledger, a scout's shortlist with a pencil mark at the cut
- **Moments:** the fit histogram and the Fit column
- **Signature:** the cut, one full-foreground line on the histogram

## What changed

- **Spacing:** nav rows 32px, group gap 24, label gap 8, banner padding 12; doubled hairline removed
- **Copy:** sentence-case labels and buttons; `Title, company, description`; `Then by`;
  `Reset sort`; histogram note split into two sentences
- **Type:** title 30/500 (was 24/600); fit ≥ 80 and high friction at 500 (was 600); no
  uppercase tracking (the `Figure` caption change reaches every chart page)
- **Details:** chips at 6px radius; Status column 88px
- **Chart:** bars stepped back to greys; the threshold drawn as a `ReferenceLine` in full
  foreground; 16px shorter
- **Bugs fixed** (bug report #188–190): slider squeezed to ~40px; `comp ≥` showing `0`;
  histogram bars half a bucket off their range

## Left alone, on purpose

- **P1 badges:** `priority.tsx` documents a measured presence ramp where P1 is meant to be
  scarce. They only look dense because the default sort puts every P1 first.
- **The filter area** still takes about a third of the first screen. Folding rarely used filters
  behind "More filters" is the biggest remaining win; it was a layout change, out of scope for
  polish mode.

## Later changes

- **2026-11-25, after the run:** the whole fit histogram block was removed (the sentence, the
  chart, "View as a table" and its note) at the user's request; the `Fit ≥` slider in the
  filter bar still sets the threshold. That also removes this run's signature, the cut line, and
  gives the table the space finding 6 above asked for: 10 rows in the first screen instead of 5.
  The rail tagline "70% of the gap was visibility" became "Analyse, plan, apply", which says
  what the product does rather than what the analysis found.

## Files

- `original.html`, `original.live.png`: static snapshot of the screen before the run
- `story.html`, `story-wide.html`: story source, three steps (Spacing, Type and copy, Details)
- `story.mp4`, `story-wide.mp4`: rendered videos, about 8 seconds each
