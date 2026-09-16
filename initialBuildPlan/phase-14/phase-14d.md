# Phase 14d — Twelve weeks: the log, cross-linked to the idea panel

**Depends on:** 14b · **Unlocks:** —
**Estimate:** 25–45K tokens · 15–25 min
**Run with:** `/model sonnet` · `/effort medium`

## Goal

The twelve-week calendar, each week showing its assigned "substantial" and "light" posts (drawn
from the idea list by id) with a shipped toggle and a free-text result field — and clicking either
post opens the exact same detail panel 14b built, not a second one.

## Why this depends on 14b specifically

`social.html:1207` (`a.onclick = function () { TAB = 'li'; openPanel(p[1]); }`) opens the idea
bank's own panel from inside the weeks view. There is exactly one panel-open mechanism in the
prototype — a module-level `CUR`/`TAB` pair — and this phase must reuse whatever 14b built for
that (almost certainly the same `Sheet` state lifted to the `/social` layout, or a shared context)
rather than building an independent second panel that could show a different `posted` state for
the same idea depending on which view opened it.

## Build

**`src/app/social/weeks/page.tsx`** — `viewWeeks` (`social.html:1186–1234`):

- A running count: "N of 12 weeks recorded" where recorded means `state.weeks[n].shipped`.
- Per week (`D.weeks`, ordered by `w.n`): the week number, `w.move` (which of M1–M6 it advances —
  cross-reference against `CONTENT.moves`, phase 15's territory, not duplicated here), buttons for
  the `substantial` (`w.big`) and `light` (`w.light`) posts that look up the idea by id
  (`byId()` in the prototype — here, a lookup against the same `ideas` + `myIdeas` list 14b's
  `all()` equivalent already assembles) and open that idea's detail panel on click, the
  checkpoint text (`w.check`), a "mark shipped" toggle, and a free-text result input.
- **`week.set` carries both fields**, not two separate patches — `{kind:'week.set', week, shipped?,
  result?}` (`patch.ts:46`) already supports partial updates; confirm the reducer's merge
  semantics (does a `week.set` with only `result` clear `shipped`, or preserve it?) against
  `patch.ts` directly before wiring the text input's `onChange`, since the prototype's own
  `o.shipped = !o.shipped` / `o.result = res.value` pattern (`social.html:1217–1226`) reads-then-
  writes the whole object and would silently lose a field if the new reducer's merge doesn't do
  the same.
- **`WeeksSchema` rejects a week entry with neither field set** (`schema.ts:141–150`'s
  `.refine(...)`, message "empty week — delete the entry instead of storing `{}`"). Unchecking
  "shipped" on a week with no result text must delete the whole entry rather than write `{}`, or
  the patch will fail schema validation the moment it reaches the server.
- The prototype's own footer line, "Stored in this browser only. Nothing leaves this file"
  (`social.html:1233`), is now **false** — the whole point of Legible is that it leaves the
  browser for a file on disk. Do not carry this sentence forward; it would misrepresent what the
  rebuild fixed.

## Done means

Every week's post buttons open the correct idea's panel with the correct posted state; toggling
`shipped` and editing `result` independently doesn't clobber the other field; the "N of 12"
count updates live.

## Verify

```bash
pnpm exec vitest run src/app/social/weeks
pnpm exec tsc --noEmit
# targeted: set result text only, reload, confirm shipped (if previously true) is still true
```
