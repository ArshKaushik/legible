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
   Deadline, Status (+ `· from your 49-JD corpus` for the ~~23~~ archive rows).

   > **`alsocorpus`, not `origin === "corpus-archive"`.** Those are two different, disjoint sets
   > in the current harvest — 23 vs. 26 rows, 0 overlap. `alsocorpus` is the one whose count
   > matches this spec's own "23", and is what the master plan's "Judgement calls" section meant.
   > Logged as bug-report #91.

3. **Fit breakdown** — the eight `fitc` sub-scores, so the number is auditable rather than magic.

   > **The sum does not always equal the displayed fit.** `score.py` caps the total at 100
   > (`min(100, tot)`); 116 of 841 current rows have a raw sum greater than the shown `fit`. The
   > breakdown shows both numbers and says so when they differ, rather than asserting they match
   > (see "Done means" below). Logged as bug-report #89.

4. A note that fit is a sorting aid, not a verdict.
5. **Notes textarea** (wiring in 9b).
6. **The description** at ~~`max-w-[64ch]`~~ `max-w-prose` `whitespace-pre-wrap`.

   > **`max-w-[64ch]` fails audit check 27** (no undocumented arbitrary values). `max-w-prose` is
   > Tailwind's own scale step (65ch — the same value phase 0's migration moved every other prose
   > block to), one character off this spec's figure. Same call 8a made for `w-panel`. Logged as
   > bug-report #92.

## The bug to fix here

`posted` is mixed-type in the source: 826 ISO strings, **11 epoch milliseconds**, 23 null. The
prototype does `String(posted).slice(0,10)` and prints `1786723394` for those eleven.
`import_harvest.py` already normalised this to `postedISO` — **use that field, not `posted`.**

> **Structurally already true.** `JobRow` has no `posted` field at all — only `postedISO` — so
> this bug cannot be reintroduced in TypeScript; the type itself refuses `job.posted`. The current
> harvest also has 0 epoch-ms rows and 26 (not 23) `postedISO` nulls, so the exact fixture this
> spec describes no longer exists to verify against. A real, different date bug turned up instead
> while implementing this: `new Date(job.postedISO)` parses a date-only string as UTC midnight,
> which `toLocaleDateString` then renders one day early west of UTC. Fixed by constructing the
> `Date` from split y/m/d parts instead. Logged as bug-report #90.

> **`fitc`/`pric`/`start`/`startx` are not actually lazy.** This route's own doc comment (8a)
> claims the row payload "deliberately omits" them, but `getJobs()` ships `jobs.json`'s rows
> unmodified, and that file already has all four on every row — only `desc` is genuinely absent
> client-side. The Role tab reads them straight off the `job` prop, not off the fetch; only the
> description text waits. Logged as bug-report #88.

## Done means

- every row renders for a fixture with all-null optionals
- the Posted row on one of the 11 epoch rows shows a real date — moot: 0 such rows exist in the
  current harvest (see above); verified instead that a real `postedISO` renders correctly in the
  reader's own local zone, which is where the actual bug was
- the fit components sum to the displayed fit — true for 725 of 841 rows; the other 116 show the
  raw sum next to the capped total instead of a false equality (see item 3 above)

## Verify

```bash
# pick an epoch-int row and confirm the panel shows a date, not a number
node -e "…find a row where typeof posted === 'number'…"
```

> No rows currently satisfy this query — see the note above. Verified instead via
> `role-tab.test.tsx`'s date-formatting test, run under the host's real `America/New_York` zone.
