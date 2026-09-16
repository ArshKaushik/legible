# Phase 14b — Idea bank: filters, list, detail panel, add-your-own

**Depends on:** 14a · **Unlocks:** 14d
**Estimate:** 40–65K tokens · 20–35 min
**Run with:** `/model sonnet` · `/effort high`

## Goal

The idea bank: filter 22 ideas plus whatever the user has added, click one for a full draft with a
"mark as posted" control that survives a reload in every browser — the exact cross-browser
guarantee phase 9 already proved for job status.

## Build

**Filter bar** (`FilterBar` shape, reusing the job board's own component conventions from
`src/components/jobs/filter-bar.tsx`, not its content): pillar select, platform select (`linkedin`/
`x`), a "under N minutes" select (`any`/`20`/`30`/`45` — `social.html:1004–1011`), `repeatable
only` and `hide posted` checkboxes, and free-text search over title + why + the LinkedIn draft
text (`social.html:859–863`). State in `nuqs`, matching the job board's `useQueryState` pattern —
five filters is small enough that hand-rolled `useState` would also work, but `nuqs` keeps the
filtered view linkable, which the prototype's own in-memory `F` object never offered.

**List** (`drawList`/`ideaRow`, `social.html:1056–1098`): grouped by pillar (`Object.keys(PL)`
order, not alphabetical — `pillars.json`'s own key order is the intended reading order), each row
showing pillar letter, title, source, a `yours` tag for user-added ideas, a `de-id` tag
(`i.deident`), a `repeat` tag, an `LI only` tag when `!i.x && i.li`, and the minute estimate. No
virtualisation needed — 22 ideas plus a handful of user additions never approaches the row count
that made the job board's table need it.

**Detail panel** — a `Sheet` + `Tabs` shell, structurally the same pattern as
`src/components/jobs/role-sheet.tsx`: title in the header, a status action (`mark as posted` /
`posted`) in the header rather than a scrollable tab body (role-sheet.tsx's own doc comment
explains why — the same reasoning applies here), three tabs (`li`, `x`, `why`) below it.
- `why` tab: a `<dl>` of pillar/effort/platform/repeatable/source/closes, the `why` prose, and a
  de-identified warning banner when `i.deident` — `social.html:898–913`.
- `li`/`x` tabs: the draft text in a `pre`-like block, a character count with an over-limit
  warning (3000 for LinkedIn, 280 for X — `social.html:885–887,925`), a template warning banner
  when `i.template`, and the status action. An empty `x` field renders "No X version. This one
  needs the length." rather than a blank tab (`social.html:917–919`).
- **No clipboard-copy button.** The prototype deliberately says "select the text above and copy
  it. Nothing here posts anything for you" (`social.html:936–937`) — a stated non-goal, not an
  oversight. Do not add a `navigator.clipboard` button; it would be scope the prototype rejected.

**Add-your-own idea** — replaces `window.prompt()` with a `Dialog`, scoped to exactly what
`idea.add` and `MyIdeasSchema` can carry (`patch.ts:44`, `schema.ts:128–137`): `Input` for `title`
(required), optional `Textarea`s for `why` and `li`. **Do not** add controls for `pillar`, `mins`,
`platform`, `source`, or `companies` — the schema's own comment (`schema.ts:132–135`) states these
are a constant render-time default for every hand-added idea, not persisted fields, and the
prototype's apparent per-idea values for them (`social.html:1034–1038`) are exactly that constant,
not real data. Leaving `why` blank is fine; the one behavioural improvement over the prototype is
that a blank `why` here means blank, not phase 10's already-diagnosed boilerplate string (bug
#118) silently standing in for it. On submit, dispatch `idea.add` with a `mine-<id>` key (either
separator the schema accepts is fine — `schema.ts:127`) generated at write time, not a
`Date.now()`-only id if a collision is possible within the same millisecond from rapid submits.

**Status wiring** — `post.set` through the same `applyStatePatches` server action and
`useOptimistic` provider phase 9 built; no new server-side code. `state.posted[id]` truthy is
`done`. The record the prototype writes is `{at}` only (`social.html:822–826`) — `PostedSchema`
(`schema.ts:107–110`) also allows an optional `note`, kept for a hand-edited store, but nothing in
this phase's own UI needs to write one.

## Done means

Filtering matches the prototype's `pass()` predicate (`social.html:853–864`) exactly — including
`hideDone` reading live `posted` state, not a stale snapshot. Marking an idea posted in one browser
and reloading in another shows it posted, proving the same cross-browser guarantee phase 9's own
verify step names. Adding an idea persists it and it survives a reload.

## Verify

```bash
pnpm exec vitest run src/app/social
pnpm exec tsc --noEmit
# cross-browser: mark one idea posted in Chrome, reload the route in Safari, confirm it shows posted
```
