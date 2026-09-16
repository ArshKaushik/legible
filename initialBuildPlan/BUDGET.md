# Budget — every phase and sub-phase at a glance

Estimates, model and effort for all 13 phases and their 32 sub-phases. Ranges are wide on purpose;
see *What breaks these numbers* at the bottom.

## The principle behind the model column

**Spend Opus where a mistake is expensive or hard to detect. Use Sonnet everywhere else.**

A mistake is expensive when it is:

| | Why | Where |
|---|---|---|
| **Silent** | you do not notice until data is gone | atomic writes, locking, the ENOENT distinction |
| **Irreversible** | it writes into your real progress | the migration |
| **Foundational** | everything sits on it and a later change cascades | schema, the pure reducer |
| **Trap-laden** | a plausible-looking answer is wrong | the TanStack sort adapter |

A mistake is cheap when it is **visible** (you see it on screen), **type-caught** (tsc finds it),
or **isolated** (one component, easy to revert). Almost all the UI work is cheap in this sense.

**The sub-phase files are what make Sonnet viable.** Each one already carries the design, the
done-condition and the verification, so a Sonnet session executes a decision rather than making
one. That is the actual mechanism by which this saves usage — not the model swap on its own.

---

## The table

Mark the **Done** column as each sub-phase lands, so this file doubles as the tracker.

`✅` complete · `🔶` partially done · blank = not started

| # | What it is | Time | Tokens | Model | Effort | Done |
|---|---|---|---|---|---|:--:|
| **1** | **Data layer — the actual fix** | **2–3h** | **155–245K** | | |   |
| 1a | Paths, zod schema, `DEFAULT_STATE` | 20–30m | 25–40K | Sonnet | medium |   |
| 1b | `patch.ts` — the pure reducer | 30–45m | 30–50K | **Opus** | high |   |
| 1c | Atomic writes + two-tier lock | 30–45m | 40–60K | **Opus** | **max** |   |
| 1d | Read/write path, log, replay invariant | 35–50m | 40–60K | **Opus** | **max** |   |
| 1e | Barrel, server action, predev gate | 20–30m | 20–35K | **Opus** | medium |   |
| **2** | ~~Static views~~ — done in 0d | — | — | — | — | ✅ |
| **3** | **Table, plain** | **45–70m** | **85–145K** | | |   |
| 3a | Normalisation + 12 column defs | 20–35m | 30–50K | Sonnet | medium |   |
| 3b | The 12 cell renderers | 20–35m | 30–50K | Sonnet | medium |   |
| 3c | Table shell + `JobsView` | 20–30m | 25–45K | Sonnet | medium |   |
| **4** | **Sorting** | **30–50m** | **60–100K** | | |   |
| 4a | `sort.ts` + the adapter | 20–30m | 30–50K | **Opus** | high |   |
| 4b | `SortBar` + 11-case matrix | 20–30m | 30–50K | Sonnet | medium |   |
| **5** | **Filters + URL state** | **45–75m** | **80–135K** | | |   |
| 5a | Parsers + `rowPasses` predicate | 20–30m | 30–50K | Sonnet | high |   |
| 5b | The 15 controls | 20–30m | 30–50K | Sonnet | medium |   |
| 5c | Reset, count, empty state | 15–25m | 20–35K | Sonnet | medium |   |
| **6** | **Search** | **30–50m** | **50–90K** | | |   |
| 6a | Server haystack + bitset route | 15–25m | 25–45K | Sonnet | high |   |
| 6b | Client hook, composed into filter | 15–25m | 25–45K | Sonnet | high |   |
| **7** | **Virtualisation** | **30–50m** | **50–90K** | | |   |
| 7a | `useVirtualizer` + fixed layout | 15–25m | 25–45K | Sonnet | high |   |
| 7b | Sticky header, cap removal | 15–25m | 25–45K | Sonnet | medium |   |
| **8** | **Detail panel** | **60–90m** | **90–150K** | | |   |
| 8a | Route + Sheet shell | 20–30m | 30–50K | Sonnet | medium |   |
| 8b | Role tab | 20–30m | 30–50K | Sonnet | medium |   |
| 8c | Company tab | 20–30m | 30–50K | Sonnet | medium |   |
| **9** | **Status, server-side — the payoff** | **55–85m** | **85–145K** | | |   |
| 9a | Action + provider + optimistic | 20–30m | 30–50K | **Opus** | high |   |
| 9b | `StatusSelect`, column, hide actioned | 20–30m | 30–50K | Sonnet | high |   |
| 9c | `/pipeline` view | 15–25m | 25–45K | Sonnet | medium |   |
| **10** | **Migration** | **60–90m** | **90–150K** | | |   |
| 10a | Export snippet + import script | 20–30m | 30–50K | **Opus** | high |   |
| 10b | `/import` conflict UI | 25–35m | 35–55K | **Opus** | high |   |
| 10c | Apply and verify | 15–25m | 25–45K | Sonnet | medium |   |
| **11** | **Keyboard + responsive** | **40–60m** | **60–110K** | | |   |
| 11a | Row keyboard navigation | 20–30m | 30–55K | Sonnet | high |   |
| 11b | Card list for narrow screens | 20–30m | 30–55K | Sonnet | medium |   |
| **12** | **Fit histogram** | **20–40m** | **30–60K** | | |   |
| 12a | The histogram | 10–20m | 15–30K | Sonnet | medium |   |
| 12b | Brushable filter wiring | 10–20m | 15–30K | Sonnet | medium |   |
| **13** | **Design audit** | **20–40m** | **40–80K** | | |   |
| 13a | Mechanical checks + lint rules | 10–20m | 20–40K | **Haiku** | medium | ✅ |
| 13b | A11y, dark mode, screenshot pass | 10–20m | 20–40K | Sonnet | high | 🔶 |
| | **Job board total** | **~8–12h** | **~875–1,500K** | | |   |

## Beyond the job board

| Phase | What | Time | Tokens | Model | Effort | Done |
|---|---|---|---|---|---|:--:|
| `social.html` | 5 views, 22 ideas, 5 books, **zero charts**, data already clean | 1.5–2.5h | 120–200K | Sonnet | medium |   |
| `dashboard.html` | 13 views, 10 charts, 22KB elicitation blob, prose that cannot be regenerated | 4–7h | 300–500K | **Opus** | high |   |

---

## Split by model

| Model | Sub-phases | Tokens | What it covers |
|---|---|---|---|
| **Opus** | 8 | ~255–410K | the whole data layer, the sort adapter, the status action, the migration |
| **Sonnet** | 23 | ~600–1,050K | all UI, all rendering, most tests |
| **Haiku** | 1 | ~20–40K | grep-based audit checks |

**Roughly 28% of the token budget needs Opus.** Effort splits: `max` on two sub-phases (1c, 1d),
`high` on eleven, `medium` on the rest. Nothing here benefits from `low`.

Worth saying plainly: **Opus tokens cost more against your limit than Sonnet tokens.** The model
column matters more for the limit than the raw token column does.

---

## Three ways to spend it

**Minimum viable — you can stop here and have a working tracker.**
`1a→1e, 3a→3c, 9a→9b` · ~230–390K · 3–4h · this is the point where you mark a role applied in
Chrome, open Safari, and it is still there.

**The comfortable board.** Add `4, 5, 6, 7, 8` · +370–615K · sorting, filters, search,
virtualisation, the detail panel.

**Everything.** Add `9c, 10, 11, 12, 13` · +245–495K · migration of your existing progress,
keyboard nav, mobile, the audit.

---

## What can run before phase 1

The dependency graph splits into **two nearly independent tracks**. They only meet at `9b`.

```
Track A — no phase 1 needed          Track B — the state layer
  3a → 3b → 3c ─┬→ 4a → 4b            1a ─┬→ 1b ─┐
                ├→ 5a → 5b → 5c            └→ 1c ─┴→ 1d → 1e
                ├→ 7a → 7b → 11a → 11b                      │
                └→ 8a ─┬→ 8b ───────────────┐               │
                       └→ 8c                │               ↓
  6a ─────────────────────────→ 6b          └──────────────→ 9a → 9b → 9c → 10
  13a → 13b                                                        ↑
                                                       (9b needs 8b AND 9a)
```

**Four sub-phases have zero dependencies: `1a`, `3a`, `6a`, `13a`.** In fact everything in
phases 3–8 and 11–13 can be built before phase 1 is written at all — only `9a` onward requires it.

| Run early | Time | Tokens | Why it is worth doing first |
|---|---|---|---|
| **13a** — audit checks as lint | 10–20m | 20–40K | Turns the design-system rules into lint *before* ten phases can drift from them. Cheapest item in the list. |
| **`pnpm refresh`** | ~10m | ~0 | Last cheap moment is before `5a` commits `620` and `6a` commits `377` as regression constants. |
| **3a → 3b** | 40–70m | 60–100K | Columns and cells. Pure rendering against data that already exists. |
| **6a** — search index | 15–25m | 25–45K | Self-contained server module, no UI dependency at all. |

### What it costs you

**`3c` is the one with a real trade-off.** It replaces `/jobs`'s honest `Empty` state — which
currently names what it is blocked on — with a table whose Status column reads `untouched` for all
860 rows and does not say why. That is arguably *less* honest than the placeholder. Either hold
`3c` until phase 1 is close, or keep a banner on the table until `9b` lands.

**`13a`'s lint rules can over-fire.** Written too strictly they will block legitimate code in
later phases. Land them as warnings first, promote to errors after phase 8.

**`pnpm refresh` breaks nothing functional**, verified:
- `/jobs`, `/method` and `/system` read `meta.json` and `jobs.json` at request time, so they
  self-update — including the priority distribution and the row counts in their ledes.
- `import_harvest.py` fails **loudly** on a bad refresh: row-count mismatch, URL mismatch,
  duplicate ids, unsafe ids. It cannot silently corrupt the harvest.
- The social pipeline's `test_design != 0` gate is **not** in the `pnpm refresh` chain, so it
  cannot trip.

What it *does* invalidate is **prose**: nine hardcoded figures in `README.md` and two doc
comments. The README is caught by the `CLAUDE.md` push rule, which is what that rule is for.

## Where to put the cheap wins

- **13a can run at any point** and is the cheapest sub-phase in the list. Running it early turns
  the design-system rules into lint, so later phases cannot drift.
- **3a–3c do not depend on phase 1.** The table reads harvest data that already exists; only the
  status column needs the db layer. If you want something visible early, this is the path.
- **`pnpm refresh` costs ~10 min and near-zero tokens**, and is best placed immediately before
  **5a** — the last moment before `620` and `377` get committed as regression constants.

---

## What breaks these numbers

**Discovery, not coding.** Phase 0 hit three unbudgeted surprises — Recharts rendering empty
`<g>` under headless capture, `react-is@16` being a red herring chased first, and pnpm 11
renaming `onlyBuiltDependencies` to `allowBuilds`. Each cost 20–40 minutes. **Assume roughly one
per two sub-phases**, and note that two of those three were found by *looking at a screenshot*,
not by a passing test.

**Subagents add 60–130K each** and are not in the table above. The two places worth one are 1c
(lock semantics) and 10b (the conflict UI) — both Opus-tier problems where a second opinion is
cheaper than a wrong answer.

**`dashboard.html` is the one with real unknowns.** The prose cannot be regenerated, the
elicitation section is a 22KB HTML blob needing re-parsing, and three of its ten graphics have
their data hardcoded in the function body. If any of those is worse than it looks, that phase
alone could double.
