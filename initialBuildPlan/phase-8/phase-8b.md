# Phase 8b — The role tab

**Depends on:** 8a · **Unlocks:** 9b
**Estimate:** 30–50K tokens · 20–30 min
**Run with:** `/model sonnet` · `/effort medium`

## Build

In DOM order:

1. **Actions** — "Open posting" link, plus the status `Select` (the control itself lands in 9b;
   leave the slot).
2. **A 19-row `<dl>`** via a `row(k,v)` helper that skips null/empty: Priority, Fit, Compensation,
   Seniority (+ years), Location, Workplace, Stated start, Role family, Archetype, Code
   expectation, Designs AI surfaces, AI tooling, Sponsorship, Platform (+ friction), Posted,
   Deadline, Status (+ `· from your 49-JD corpus` for the 23 archive rows).
3. **Fit breakdown** — the eight `fitc` sub-scores, so the number is auditable rather than magic.
4. A note that fit is a sorting aid, not a verdict.
5. **Notes textarea** (wiring in 9b).
6. **The description** at `max-w-[64ch] whitespace-pre-wrap`.

## The bug to fix here

`posted` is mixed-type in the source: 826 ISO strings, **11 epoch milliseconds**, 23 null. The
prototype does `String(posted).slice(0,10)` and prints `1786723394` for those eleven.
`import_harvest.py` already normalised this to `postedISO` — **use that field, not `posted`.**

## Done means

- every row renders for a fixture with all-null optionals
- the Posted row on one of the 11 epoch rows shows a real date
- the fit components sum to the displayed fit

## Verify

```bash
# pick an epoch-int row and confirm the panel shows a date, not a number
node -e "…find a row where typeof posted === 'number'…"
```
