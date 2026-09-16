# Phase 13a — Mechanical checks

**Depends on:** — · **Unlocks:** 13b
**Estimate:** 20–40K tokens · 10–20 min
**Run with:** `/model haiku` · `/effort medium`

## Build

Wire these as a `pnpm exec` script and, where possible, ESLint rules — so they fail in CI rather
than in review.

| # | Check | Command |
|---|---|---|
| 18 | zero bespoke tokens | `grep -rE 'text-(ink\|micro\|ui\|body\|reading)\|bg-(paper\|plane\|leg\|cap\|ok)\|border-rule' src/` → 0 |
| 19 | no raw colours | `grep -rE '#[0-9a-fA-F]{6}\|rgba?\(' src/` → only the documented `system/page.tsx` claims and stock `ui/` |
| 20 | no raw `var()` into charts | `grep -rE 'fill: *"var\(' src/` → only shadcn tokens |
| 21 | preset intact | `components.json` = `base-mira` / `neutral` / `lucide` |
| 22 | fonts literal | no `--font-sans: var(--font-sans)`; variables on `<html>` |
| 23 | radius is the preset's | `--radius: 4px` appears nowhere |
| 24 | no dual-axis | `grep -c yAxisId src/` → 0 |
| 25 | charts deterministic | render twice, diff the SVG |
| 26 | every route 200 | all seven nav links |
| 27 | no arbitrary spacing | `grep -rE 'p-\[\|gap-\[\|w-\[[0-9]+px' src/` → only documented exceptions |
| 28 | README figures current | each figure matched *in context* against `meta.json` — added after `pnpm refresh` left nine stale |

## Done means

One command runs all eleven and exits non-zero on any failure.

## Verify

```bash
pnpm run audit   # new script
```

Each check was negative-tested: a violation was injected, the check failed, the violation was
reverted. Check 28 failed that test on its first version — it used `includes(figure)`, which
stays true while any one of three occurrences is correct, so reverting a single `841` to `860`
went undetected. It now matches each figure against the sentence that asserts it, and fails
loudly if that sentence is reworded, since a silently unmatched regex is coverage lost.
