# Initial build plan — bug report

Every defect found while building a phase, with how it was found and whether it is fixed.

The **How found** column is the one worth reading. A bug caught by a gate is cheap; a bug that
sat behind green gates is the reason the phase-check protocol exists. So far **five defects
passed every automated gate** and were found only by deliberately probing for them.

**Severity**

| | |
|---|---|
| **severe** | Silent data loss, wrong output shipped, or a whole command crashing |
| **medium** | Real defect with a workaround, or a check that does not check what it claims |
| **minor** | Cosmetic, documentation, tooling friction, or self-inflicted during editing |

**Status** — `fixed`, `pinned` (not our bug; a test locks the behaviour so a change is loud),
`open` (deferred, with the phase that owns it).

---

## Phase 0a–0d — scaffold, preset, theming, routes

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 1 | Bespoke paper/ink theme built instead of shadcn's. I ported the prototype's CSS and argued for it in the plan; it was never asked for | severe | **User caught it.** No gate existed | fixed — preset `b1D0dxoG` re-applied, plan sections rewritten |
| 2 | Preset resolved to `radix-mira`, not `base-mira`. The `--base` enum is `radix\|base\|aria`, not `base-ui` | medium | `components.json` read back after apply | fixed — `init -d -y --base base -f`, then re-apply |
| 3 | Recharts rendered empty `<g>`. Marks animate from width 0 and a width-0 `Rectangle` returns `null`, so nothing appeared under headless capture | severe | **Looking at a screenshot.** Structural asserts passed for three rounds while the chart drew nothing | fixed — `isAnimationActive={false}` on every mark |
| 4 | I blamed the hidden XAxis, then `reactCompiler`, then `react-is@16` for #3. All three were wrong | medium | Each hypothesis tested and falsified in turn | fixed — both wrong changes reverted; `react-is@19` kept as independently correct and flagged as *not* the cause |
| 5 | `@theme inline` got `--font-sans: var(--font-sans)` — circular, resolves to nothing at parse time | medium | Fonts visibly not loading | fixed — `--font-geist-sans` indirection |
| 6 | Dark-mode priority ramp derived from oklch lightness arithmetic. Compositing happens in **sRGB**, so the fix moved rank 2 *toward* rank 3 (gap 57→45) | medium | **Pixel-sampling the rendered output.** The reasoning looked sound | fixed — single-mechanism alpha ramp; measured 229/54/31/10 vs predicted 229/53.8/31.9/10 |
| 7 | `sips --cropOffset` takes Y then X. Transposed args produced blank crops | minor | Blank images | fixed |
| 8 | `text-[11px]` drift on `/system` | minor | **Audit check 27, on its first run** | fixed — `text-xs` |
| 9 | `/system` hardcoded the priority distribution as literals | medium | Noticed the numbers would lie after any re-harvest | fixed — derived from `getJobs()` |

## Toolchain

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 10 | `pnpm dev` failed with `ERR_PNPM_IGNORED_BUILDS: unrs-resolver`. `onlyBuiltDependencies` is the pnpm 10 key and is **silently ignored** by pnpm 11 | medium | **User reported it.** Two documented fixes failed before `pnpm config list` revealed the real key | fixed — `allowBuilds: {unrs-resolver: true}` in `pnpm-workspace.yaml` |
| 11 | `pnpm refresh` crashed: `AttributeError: 'str' object has no attribute 'get'`. Board `anjuna` (index 873) returns `{"ok": false, ...}` rather than a list | severe | Ran the command | fixed — one-line `isinstance` guard in `harvest_all.py`, user-approved, backup at `.bak` |
| 12 | I claimed `_qa/dashboard-content.json` was the source of record for prose. It is the pre-rewrite third-person version | minor | Diffed it | fixed — corrected in the plan |

## Post-refresh (2026-09-15)

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 13 | `pnpm refresh` moved nine figures and left the README asserting the old ones (860→841, 844→825, 396→401, 32,900→33,082, date 09-10→09-15) | medium | Compared `meta.json` to the README by hand | fixed — plus **audit check 28** so it cannot recur |
| 14 | **Audit check 28 v1 did not work.** It used `includes(figure)`, which stays true while any one of three occurrences is correct, so reverting one `841` to `860` passed | medium | **Negative-testing my own new check.** It reported `ok` when it should have failed | fixed — each figure now matched against the sentence that asserts it; also fails on a reworded sentence, since an unmatched regex is coverage silently lost |
| 15 | Doc comments restated harvest counts. `priority.tsx` carried both "860 times" and the old `80/303/282/129/66` split | minor | Grepped `src/` for harvest figures | fixed — comments point at `/system`, which derives them |
| 16 | README claimed the pipeline is "never modified" after `harvest_all.py` took the guard in #11 | minor | Re-read the claim | fixed — now states the one agreed exception and that the tree is not under git |

## Phase 13a — the mechanical audit

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 17 | `pnpm lint` failed: 1 error + 12 warnings, pre-existing and unnoticed | minor | Ran `pnpm lint` for the first time | fixed |
| 18 | My regex rewrite of `audit.mjs` corrupted the file — twice. `re.S` backtracked across lines, then an off-by-one paren | minor (self-inflicted) | `node --check` and the audit failing immediately | fixed — restored from git, redone line-by-line |

## Phase 1a — paths, schema, errors

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 19 | **`Object.freeze` is shallow.** `DEFAULT_STATE.jobs` was writable, and `readState()` returns that exact object on ENOENT — so one `state.jobs[id] = …` mutates the module constant and every later "fresh" read in the process inherits it | severe | **Probing after green gates.** `tsc`, `lint`, 22 tests and the audit all passed with this present | fixed — `deepFreeze`, plus a test that attempts the mutation |
| 20 | `formatIssues` dropped nested zod issues. A bad record key reports as `invalid_key` with the flat text "Invalid key in record" and hides the real constraint one level down — so the error screen would say a key is wrong but never what shape it should be | medium | **Two tests failed** asserting on key-format messages | fixed — `formatIssues` recurses |
| 21 | `next build` had never been run at all | medium (process gap) | Asked what had *not* been checked | fixed — it passes; now part of the phase-check |
| 22 | The plan said corpus ids are `corpus-<jd_id>`. The importer emits `corpus_` | minor | **Checked the real data instead of the plan.** Had I trusted the plan, the `JOB_ID` regex would have rejected 26 live rows | fixed — regex verified against all 841 ids |
| 23 | zod silently drops a `__proto__` key: no issue raised, no prototype polluted | minor | Probing | **pinned** — safe behaviour, but silent; a test fails if a future zod passes the key through |

## Phase 1b — the pure reducer

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 24 | `MyIdeasSchema` required `mine_<base36>`. The prototype writes **`mine-<epoch ms>`**, with a hyphen (`social.html:1033`) | medium | **Read the prototype instead of the plan.** Would have failed every existing idea at import | fixed — both forms accepted, so ids carry through verbatim |
| 25 | `MyIdeasSchema` had a `note` field. A real user idea carries `why` and `li` (`social.html:1034-1037`) | medium | Same | fixed |
| 26 | `patch.test.ts` imported `State` from `./patch`, which does not export it | minor | **`pnpm build` only.** 76 tests passed green — vitest strips types with esbuild rather than checking them | fixed — plus `pnpm typecheck`, since `pnpm test` structurally cannot catch this class |
| 27 | Phase 1b's own verify command, `grep -c "Date.now" patch.ts`, returns **1** and always will — it matches the doc comment explaining why `Date.now` is banned | minor (spec bug) | Ran the spec's own command | fixed — **audit check 29** strips comments, also catches `new Date`/`crypto.randomUUID`/`process.*`, and requires every import to be type-only |
| 28 | `done` exists in **two** localStorage namespaces meaning different things — moves in `skillgap`, posted ideas in `social`. An importer keying on the bare name merges them and loses both | medium (latent, phase 10) | Mapping every prototype key to its new home | fixed — recorded in `phase-10a.md` with line references, before it could bite |

## Phase 1c — atomic writes and the two-tier lock

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 30 | **A mutation test silently did not run.** `vitest -t "four processes"` matched nothing — the test is named "…4 processes…" — and reported `18 skipped`, which reads a lot like a pass at a glance. The mutation it was meant to check (tier 2 removed, the one the spec singles out) went unverified | medium | Reading the counts instead of the colour. `18 skipped (18)` next to four other results that said `1 failed` | fixed — re-ran with a matching filter; the cross-process test does fail when tier 2 is removed |
| 31 | The spec says "**both** `.then(ok, err)` pairs matter — a rejected write must not poison every subsequent write." Not true as stated: they are *individually redundant*. Removing either alone still does not wedge the queue; only removing both does | minor (spec + my comment repeated the claim) | **Mutation-testing.** M3 removed the first handler and the wedge test **passed**, which meant either the test or the claim was wrong. Isolating it (M11/M12) showed it was the claim | fixed — both handlers kept, since each then holds on its own terms rather than by depending on the other line; comment and `phase-1c.md` now state what is actually true |
| 32 | `writeFileAtomic` and `appendLineDurable` failed with a raw `ENOENT` naming a `.tmp` file when the database directory was missing, while `withLock` silently creates it — so a first run off the locked path would produce a baffling error about a file nobody asked for | minor | **Probing after green gates.** 17 + 18 tests passed without covering a missing directory | fixed — kept strict rather than auto-creating (a silent `mkdir` lets a mistyped path file your progress where you will never look), but the error now names the missing directory |
| 33 | Node 24 strips TypeScript natively but refuses extensionless relative imports, and `esbuild` is not resolvable (pnpm does not hoist; Vite 7 ships rolldown) — so the 4 worker processes could not load the real `lock.ts` | minor (tooling) | Trying it | fixed — a 12-line `node:module` `registerHooks` resolver, preloaded with `--import`. No new dependency, and the workers load the actual source rather than a copy |

## Phase 1d — read/write path and the replay invariant

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 34 | **`backup()` ignored the `statePath` it was given** and used the module-level `BACKUP_DIR`, so a caller pointed at one database filed its backups against another. The test suite, aimed at a tmpdir, was writing real files into the repo's `database/.backups/` | medium | A test failed on `readdir` of a directory that did not exist — then `ls database/.backups` showed 12 files the tests had just written there | fixed — derived from `dirname(statePath)`; same for the `mkdir`. Regression test asserts backups land beside the given snapshot AND that the repo's `database/.backups` stays absent |
| 35 | An assertion read `warn.mock.calls` **after** `mockRestore()`. vitest's `mockRestore` also resets the recorded calls, so the assertion compared against `""` and the test failed for a reason unrelated to the code under test | minor | The failure message said `expected '' to match /torn final line/` — the empty string, not a wrong string | fixed — capture the calls before restoring |
| 36 | `changes.ts` could not import `@/server/harvest` for `buildRef`: that module opens with `import "server-only"` and pulls in React's `cache`, so `scripts/replay.ts` and the tests would throw outside a React server context | minor (design, caught before writing it) | Reading `harvest.ts` before depending on it | fixed — the job lookup is injected, with a default that reads `jobs.json` directly behind a `globalThis` memo. Recovery tooling that needs the framework healthy is not recovery tooling |

## Phase 1e — barrel, server action, predev gate

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 37 | **The predev gate failed on a healthy database.** `verify-db.ts` and `replay.ts` compared states with `JSON.stringify`, which is key-order sensitive: zod's parse output is in SCHEMA order while `replay` preserves insertion order. It reported "the log rebuilds to seq 3, the snapshot is at seq 3" and exited non-zero | medium | Negative-testing the gate. Cases G1/G2 failed correctly; G3/G4 kept failing after the database was healthy again | fixed — `sameState()` compares canonically. A gate that fails when nothing is wrong is a gate you learn to skip, which is worse than not having one |
| 38 | **Four build tests silently tested nothing.** The scratch route lived in `src/app/__scratch/` — a leading underscore makes it a Next *private folder*, excluded from routing — so the component was never compiled. I read four `✓ Compiled successfully` results as evidence | medium | Counting routes in the build output: nine listed, and `/scratch` was not among them | fixed — renamed to a real route; the barrel test then failed correctly, with the import chain named |
| 39 | The barrel's server boundary was a doc comment. Measured: a client component importing it still builds, because Turbopack shakes out the unreachable half — so the rule was advisory, and one refactor from shipping `fs` to the browser with no error | minor | Probing the claim in my own comment rather than trusting it | fixed — `import "server-only"` makes it a build failure at the import site, verified |
| 40 | `timeout` does not exist on macOS, so `timeout 25 pnpm dev` produced no output and I briefly read that as "predev never fires" | minor (self-inflicted) | The literal message `command not found: timeout` | fixed — backgrounded the process and killed the group instead. predev does fire, and a failing gate **does** block `next dev` |
| 41 | Two tests failed for environment-dependent reasons, not for the code: one asserted `database/.backups` does not exist (real use creates it), the other asserted two stringifications differ (they agree or not depending on the patch sequence) | minor | They failed right after an end-to-end run that had legitimately created the directory | fixed — compare the listing before/after, and assert the property rather than an incidental difference |
| 42 | `pnpm exec tsc --noEmit` fails after `rm -rf .next` with `Cannot find name 'LayoutProps'` — Next generates those globals into `.next/types`, so typechecking depends on a build having run | minor (tooling) | Clearing `.next` to work around a Turbopack internal error | documented — run `pnpm build` (or `pnpm dev`) before `pnpm typecheck` on a clean tree |

## Tracking

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 43 | **Audit check 30 silently stopped checking.** It read the *last* cell of a `BUDGET.md` row as the Done marker. Adding a description column after Done made the last cell prose, so every sub-phase parsed as not-done and the check could never fail | medium | Noticing the parser's assumption while adding the column — it still printed `ok`, which is exactly what it would print if it were working | fixed — reads the Done column by index; re-negative-tested, including the 🔶 near-miss |
| 44 | The estimates in `BUDGET.md` were roughly **2.5× the real time**. The first six sub-phases came in at about 40% of estimate, so a "35–50m" phase was ~12m | minor | **User noticed**, from doing the work | fixed — completed rows now carry measured times (✱), the rest are rescaled by 0.4. Token figures deliberately left alone, since nothing has measured them |

## Phase 3a — normalisation and column definitions

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 45 | **`pnpm add @tanstack/react-table` installed 9.2.4**, a major rewrite with a different `ColumnDef`/`ColumnMeta` generic signature (`TFeatures` type parameter, `meta` wired per-table). Every later phase (4a's adapter, `SortingState`, `sortDescFirst`) is written against the well-known v8 API | medium | `tsc --noEmit` failed immediately with generic-arity errors that did not match anything in the spec | fixed — pinned to `8.21.3`. Rewriting the rest of the plan for v9 was out of scope for one sub-phase |
| 46 | The spec's own verify command, `node -e "…assert 12 columns…"`, cannot run: `columns.tsx` has no JSX in it, so the `.tsx` extension was needless, and plain `node`'s native type-stripping does not handle `.tsx` at all | minor | Running the spec's command literally, rather than assuming it would work | fixed — renamed to `columns.ts`. Both the column-count guard and the accessor tests now run under plain `node`, not only vitest |
| 47 | **A mutation test's `-t` filter matched nothing** for the `pri`/`sortDescFirst` case and reported `9 skipped (9)` — the fourth time in this build a filter has silently selected zero tests | minor | Reading the count, per the bug report's own habit #5 | fixed — matched against the test's real title; the mutation is caught |
| 48 | My own test invented a 3-argument call signature for `accessorFn` (`(row, index, rows)`), copying a `sortingFn`-shaped call rather than the real one. `tsc` caught it immediately — `AccessorFn` in v8 is `(originalRow, index) => value`, two arguments | minor (self-inflicted) | `tsc --noEmit` on the test file | fixed — calls now match the real signature |

## Phase 3b — cell renderers

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 49 | The test file used `.tsx` but `vitest.config.mts` only included `src/**/*.test.ts` — a `.test.tsx` suite would have silently matched zero tests | medium (caught before it bit) | Checked the config before writing the first `.tsx` test, rather than discovering an "0 tests" report later | fixed — `include` widened to also match `.test.tsx` |
| 50 | `LiveValue` can return `null` (the `live` case renders nothing) but the test file's `CELLS` array was typed as `React.ReactElement`, not `ReactElement \| null` | minor | `pnpm exec tsc --noEmit` — vitest's 207/207 green run did not see this, same class as #26 in 1b | fixed — widened the array's element type |
| 51 | Audit check 27 flagged `h-[3px]` on the Fit meter as an undocumented arbitrary value. It is not drift: the phase-3b spec asks for exactly "a 3px meter bar", and Tailwind's nearest scale steps (`h-0.5`=2px, `h-1`=4px) both miss visibly | minor | `pnpm run audit` failing after the cell was otherwise complete | fixed — added as a narrow, commented exception; negative-tested that a different arbitrary height (`h-[7px]`) still fails |

## Phase 3c — table shell

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 52 | **Deadline and Posted showed duplicate content on every row.** `dl` (a real stated deadline) is non-null on 0 of 841 rows, so the Deadline column always fell back to the same staleness word Posted already displayed | medium | **User looked at a real screenshot of the running page and caught it** — the exact verification step this phase's spec calls for, working as intended. Not visible from any structural check: both cells render exactly what their code says to render | fixed — merged into one Posted column (`"62d · stale"`); `postedLabel()` still prefers a real `dl` when present (`"62d · due 2026-10-01"`), so the merge cannot silently drop deadline data if the harvest ever produces one again. Table drops from 12 to 11 columns. This exact merge was suggested — and deliberately left undecided — in the original master plan's "judgement calls" section |
| 53 | The Claude in Chrome browser extension would not connect this session, blocking the model-driven screenshot step entirely | minor (environment) | `tabs_context_mcp` returned "not connected" repeatedly, and `list_connected_browsers` returned an empty list even after the user attempted to grant Screen Recording permission | worked around — user opened the page in Brave directly and reported what they saw, which is what caught #52. Not fixed; the extension may need a full browser restart or a permission re-grant outside this session |

## Phase 4a — sort state and the adapter

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 54 | **The spec undercounts the `sortDescFirst` trap.** It says "four of your columns produce numbers"; it is **five**. `getAutoSortDir()` returns `'asc'` only for STRINGS, and `status`'s accessor returns `statusRank()` — a number. Without the table-level default, a plain click on Status would start at "untouched" and run the pipeline backwards | medium | Reading `RowSorting.js`'s `getAutoSortDir` source rather than trusting the spec's count | fixed — `sortDescFirst: false` at table level covers all five; a test pins Status to ascending and names why. Spec corrected |
| 55 | **My own first draft of the sort tests could not fail on this phase's central risk.** All 22 drove sorting through *controlled* state, which bypasses `getFirstSortDir()` entirely — so every one of them passed whether or not the trap was handled | medium (self-inflicted) | Asking "what would still pass if I deleted the fix?" before trusting a green run | fixed — added `firstSortDirs()` and `clickColumn()` probes that read the real table instance; deleting the table-level option now fails 3 tests |
| 56 | `@tanstack/table-core` cannot be imported directly in tests — pnpm does not hoist it and it is not a direct dependency | minor (tooling) | A probe test failed with "Cannot find package" | worked around — `@tanstack/react-table` re-exports what is needed, and hooks run under `renderToStaticMarkup`, so the real sort pipeline is testable in Node with no new dependency and no jsdom |

## Phase 4b — sort bar and the test matrix

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 57 | **A chip-label click is not the same call as a header click.** TanStack's non-multi toggle REPLACES the whole sort unless the column is already the sort's own last entry, which would silently discard other levels when flipping an earlier chip in a stack. The spec's target line implies "flips just that level" without naming the mechanism | medium | Reading `RowSorting.js`'s branch logic (`"Normal mode"` vs `"Multi-mode"`) before writing the function, rather than assuming `toggleSorting()` alone was correct | fixed — `flipLevel` always passes `multi: true`, which takes the in-place map branch regardless of the column's position. Mutation-tested: forcing `multi: false` fails case 9 |
| 58 | **`reset sort` calling `setSorting(DEFAULT_SORTING)` looks equivalent to `setSorting([])` and is not.** `resolveSorting` only treats an empty array as "restore the soft default"; handing it a non-empty array identical to the default is treated as an explicit re-choice (`soft: false`), so the button would immediately re-render itself instead of disappearing | medium | Worked through `resolveSorting`'s contract before writing `resetSort`, rather than after shipping a version that looked right | fixed — `resetSort` calls `setSorting([])`, reusing the exact mechanism "removing the last level" already relies on. Mutation-tested |
| 59 | Case 11's first draft re-tested `resolveSorting` (already covered in 4a) rather than the actual new thing in 4b — the `!soft` render guard on the reset button | minor | Re-reading my own test after it passed and asking whether it tested what the case name claimed | fixed — renders `<SortBar>` with both `soft` values and asserts the button's presence directly |

## Phase 5a — parsers and the predicate

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 60 | **The spec's regression number is stale.** "620 of 860" was measured before this build's own `pnpm refresh` moved the harvest to 841 rows (19 closed). Asserting 620 against the current data would either fail immediately or, worse, tempt weakening the test to match the number instead of the other way round | medium | Computed the real default-filter pass count against `database/harvest/jobs.json` before writing the assertion, rather than trusting the spec's literal | fixed — asserts **600 of 841**, with the recalculation shown in the test itself, not just in this log |
| 61 | `ai` and `wp` (workplace) have no precomputed facet in `database/harvest/jobs.json` — `ai` is a two-value `JobRow` field the importer never aggregates, and `wp` is exactly the filter bug #9 flagged as missing from the prototype entirely | minor | Checked `Facets`' actual keys (`fam, arch, sen, plat, fric, live, kind, spons` — 8, not 10) before writing `buildFilterParsers`, rather than assuming `FACETS.ai` existed | fixed — both use a literal array, same pattern the spec already used for `wp` |
| 62 | A mutation on the `comp` filter's `row.lo &&` truthiness guard produced **no observable test failure** — not a false negative, a genuine redundancy: `null >= X` and `undefined >= X` both coerce to `false` in JS for any positive `X`, so the guard is provably unreachable-changing | minor (verified, not a bug) | Mutation-testing found a mutation that didn't fail anything, and I checked why rather than assuming the test was weak | documented in a comment rather than silently left; kept for fidelity to the prototype's exact `!(j.lo && j.lo >= F.comp)` form, which a future reader would otherwise reasonably try to "simplify" into something that actually differs |

## Phase 5b — the filter bar

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 63 | **The spec's own control table omits `fresh`.** It lists 15 controls (q, 10 selects, fit, comp, hideDone, reset) but `fresh` ("posted within") is a fully-specified filter in 5a's `filterParsers`/`rowPasses` (already tested there) and was a REAL, working `Select` in the prototype (`sel("posted","fresh",["7","30","90"],...)`). Following the spec literally would have shipped a filter with data-layer support and zero way to reach it | medium | Read the prototype's actual `filterBar()` function before trusting the spec's control count, the same habit that caught the sortDescFirst undercount in 4a | fixed — added as the 16th control, using the prototype's own preset values and label format (`"last Nd"`). Spec corrected |
| 64 | **A cross-test failure with no thrown error anywhere.** Four `use-job-filters` tests failed only when run together in one file — never individually — with a later test's `Probe` component's first render simply never committing (`waitFor` timed out) and no exception, no `console.error`, no unhandled rejection. Traced through: DOM reset, URL reset, module-registry reset (`vi.resetModules()`) all failed to fix it | medium | Bisected test-by-test rather than accepting "flaky" — narrowed to the exact pair of tests, then to the exact code shape shared by every failing test: two SEPARATE `act()` calls per state transition (`act(() => setFilters(...))` followed by a second, later `await act(async () => { sleep })`), rather than one `act()` wrapping the whole transition | fixed — every transition collapsed into a single `await act(async () => { setFilters(...); await sleep })`. Verified stable across 3 consecutive full-suite runs, not just once |
| 65 | **`next build` failed for the first time in this project**: `useSearchParams() should be wrapped in a suspense boundary at page "/jobs"`. nuqs's Next adapter calls `useSearchParams()` internally, which Next refuses to statically prerender without a `<Suspense>` boundary above it | medium | Ran `pnpm build` as part of the gate suite, not skipped because `pnpm dev`/`pnpm test` were already green | fixed — `<JobsView>` wrapped in `<Suspense>` with a `Skeleton` fallback in `page.tsx`. The fallback is for the static-export code path; the real page reads the search string synchronously on first client paint |
| 66 | jsdom + `@testing-library/react` had to be added as devDependencies — the first time this build has needed them. `renderToStaticMarkup` (used for every interactive test since 3b) skips React's effect phase entirely, and nuqs's URL-sync machinery runs through effects; a `setFilters` call after `renderToStaticMarkup` produced a state update with zero `onUrlUpdate` events, confirmed by probing before adding anything | minor (scope, justified) | Probed the actual limitation before reaching for a new dependency, rather than assuming one was needed | added — scoped to `// @vitest-environment jsdom` per file; the rest of the suite stays on the lighter `node` environment |

## Phase 5c — reset, count, and the empty state

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 67 | The spec's regression numbers ("620", "636") and empty-state example ("`fam=research`") needed checking against the current harvest rather than trusted outright — `fam: "research"` looked at first glance like it might be another stale example (it was truncated out of an earlier `print()` of the facet list in this session), and the reset target had already moved from 620 to 600 in 5a/5b | minor | Recomputed both directly: `research` is a real, current `fam` value (9 values total, only 8 were visible in an earlier truncated listing), and `fam=research + fit>=95` genuinely yields 0 of 841 live rows today | confirmed accurate as written — `research` needed no correction, only the count (620→600, matching 5a/5b) |
| 68 | A first pass at `ActiveFilters` left a literal `ROLE_COUNT_PLACEHOLDER = ""` spliced into the count label instead of a real `total` prop — a leftover from restructuring the component mid-write | minor (self-inflicted) | Reviewing my own draft before running anything | fixed before it was ever tested — `total` added as a real prop from `jobs.length` |
| 69 | Verifying the live count label with a plain regex found nothing on either the default page or a filtered one, looking like the label had not rendered at all | minor (verification, not a bug) | React inserts `<!-- -->` comment markers between adjacent interpolated JSX expressions, splitting `{count} of {total} roles` into `600<!-- --> of <!-- -->841<!-- --> roles` — invisible to a regex expecting contiguous text. Same family as the `grep -c` single-line and `<tr` substring mistakes earlier in this build | not a bug — re-verified with a comment-tolerant pattern, both counts (600/841 default, 510/841 for `fam=product`) matched an independent Python recount exactly |

## Phase 6a — server haystack and the bitset route

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 70 | **`server-only`, imported by `harvest.ts` and `db.ts` since early phases, was never an actual installed dependency** — it resolved only through Next's own bundler tooling, never through plain Node/pnpm resolution. Its real runtime behaviour, confirmed by probing, is an UNCONDITIONAL throw; the "safe on the server" property comes entirely from Next swapping the module for a no-op in server bundles, a substitution that does not exist under plain `vitest` | medium | Tried to import `@/server/harvest` from a test for the first time in this build and hit `Cannot find package 'server-only'` | fixed two ways: (1) pinned it as a real, explicit `dependencies` entry rather than relying on hidden transitive resolution — the same category of fix as 4a's `@tanstack/table-core`; (2) `search-index.ts` itself reads `database/harvest/` directly with `node:fs`, mirroring `db/changes.ts`'s established pattern, so it never needs the guard at all and stays testable under plain vitest |
| 71 | **The spec's regression numbers are stale** — `n: 860` and popcount `377` predate this build's own `pnpm refresh`. Following them would have asserted a number that no longer describes the harvest | medium | Recomputed both directly against the current `database/harvest/jobs.json` + `descriptions.json` before writing the test, rather than trusting the spec's literals — the same habit as #60/#67 | fixed — asserts `n: 841`, popcount `367`. Verified again live against the running server (`curl`), not only in the unit test |
| 72 | **`searchBits` checked the query-level LRU cache BEFORE calling `haystack()`**, so a cache hit never reached the buildId-freshness check at all. A query cached under an old harvest build would stay stuck serving stale results — silently, for as long as it survived in the 200-entry LRU — even though the haystack-rebuild logic and its `lru.clear()` were both individually correct | severe (would have been silent, data-facing) | My own buildId-invalidation test failed: expected `popcount 2` after a simulated refresh, got `1` — the stale, pre-refresh answer. Traced to the two cache checks running in the wrong order | fixed — `haystack()` (and its freshness check) now runs before the query cache is ever consulted. Mutation-tested: reverting the order reproduces the exact failure the test caught |
| 73 | A mutation dropping `loc` from the haystack string survived every existing test untouched, because the one test that inspects bit-for-bit correctness (`"bit i is set exactly..."`) deliberately only recomputes `co`/`t`/`desc` as a documented subset, and no other test happened to depend on a `loc`-only match | minor | Mutation-testing after the suite was green, not stopping at "it passed" | fixed — a dedicated fixture test with a `loc`-only distinguishing match closes the gap; confirmed it now fails on the same mutation |

## Phase 6b — client wiring

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 74 | `setBits(null)` for the empty-query case sat as the first line inside the effect body — a real `react-hooks/set-state-in-effect` lint ERROR, not a warning. The value is fully derivable from `q` at render time and never needed to go through state at all | minor | `pnpm lint` failed outright, not just a new warning | fixed before writing any tests against it — restructured so only the cache-hit and fetch-success paths ever call `setState`; the empty-query `null` is computed directly in the return statement |
| 75 | A mutation test's first attempt used a `-t` filter (`"least-significant-bit"`) that happened to select the one `hasBit` test whose indices (0–3) cannot distinguish `i & 7` from `i % 7` — they agree for every value under 7 | minor | Reading the test COUNT rather than the pass/fail colour: `1 passed | 5 skipped` on a mutation that should have failed something, the same habit as #30/#38/#40/#47/#59 | fixed — re-ran without the filter; two of the other five tests fail on the same mutation, confirming the suite as a whole does catch it |

## Phase 7a — the virtualiser

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 76 | The spec's `estimateSize` snippet branches on a `narrow` flag for a 132px card row. That card layout does not exist — phase 11b builds it — so there is nothing to branch to yet | minor (deferred, not a bug) | Checked the sequencing (11b comes after 7a) before building a branch to a UI that isn't there | deferred explicitly rather than stubbed with an unreachable literal; noted in `jobs-table.tsx`'s own comment for whoever builds 11b |
| 77 | **Verified rather than assumed: does `ref={virtualizer.measureElement}` on `TableRow` — a plain function component with no `forwardRef` and no destructured `ref` param — actually reach the real `<tr>` DOM node?** If it silently didn't, dynamic row-height correction would never run and every row would stay pinned at the 34px estimate, which is wrong for the ~40% of rows with a two-line cell | medium (would have been silent) | A DOM-mounted probe (`render()` + a ref callback), not inference from React 19's release notes | confirmed working — React 19's ref-as-prop support reaches `TableRow` correctly; the probe's callback received a real `HTMLTableRowElement` |
| 78 | The virtualised table's `<tbody>` renders **zero rows during SSR** — `getScrollElement()` has no real element to measure before the client mounts, so `getVirtualItems()` returns empty and only the header `<tr>` ships in the initial HTML | minor (expected library behaviour, not a defect) | `curl`'d the live page and counted exactly 1 `data-slot="table-row"` — investigated rather than assumed a bug, and confirmed this is `@tanstack/react-virtual`'s standard, documented pattern (a `null`-until-mounted scroll ref) | not fixed — this is correct behaviour. Flagged because it means a brief empty-table window between paint and hydration, worth a real look rather than assumed invisible |

## Phase 7b — sticky header and cap removal

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 79 | The spec's own verify command, `grep -rc "400" src/components/jobs/ \| grep -v ':0'`, would have returned a false positive against MY OWN 7a doc comment, which named the historical bug by its number ("the prototype's 400-row cap") — a documentation string, not a functional cap | minor (spec/self, caught before running the check) | Ran the spec's literal grep before assuming it would pass, per the habit of verifying a check actually checks what it claims (#14, #59, #75) | fixed — reworded the comment to describe the bug without repeating its number, so the grep genuinely reports what it is supposed to |
| 80 | A first attempt at the "reset scroll on filter change, preserve on sort change" `eslint-disable-next-line` comment spanned three `//` lines before the actual disable directive, so the directive suppressed the WRONG line (a comment, not the dependency array) — `pnpm lint` then reported both an unused-disable warning AND the missing-dependency warning it was meant to suppress | minor (self-inflicted) | `pnpm lint`, not assumed clean because the code "looked" documented | fixed — the directive is now the single line immediately above the line it targets, with all prose moved above it |
| 81 | **`virtualizer.scrollToOffset(0)` does not move jsdom's `scrollTop` at all** — a probe set `scrollTop` to 500 manually, called `scrollToOffset(0)`, and it stayed at 500. jsdom has no real layout engine, so the virtualizer's internal `scrollHeight`/`clientHeight` reads are 0 and it has nothing to scroll by its own accounting | medium (a real testing-environment limit, not a product bug) | Probed before writing the test suite, rather than writing scroll-position assertions that would have silently tested nothing (passing regardless of whether the reset logic worked) | worked around — extracted the actual DECISION (call `scrollToOffset(0)` exactly when a dependency's reference changes, skip the first render) into `useScrollToTopOnChange`, exported and tested against a mock `{ scrollToOffset }` spy instead of a real virtualizer, so the test exercises the logic 7b actually adds rather than jsdom's absent scroll physics |

## Phase 8a — the detail panel: route, hook, Sheet shell

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 82 | The spec claims the Sheet width should be `w-panel` (520px), calling it "the one layout token kept from the old system." `grep -n "panel\|spacing-rail\|w-panel" src/app/globals.css` shows only `--spacing-rail: 206px`; no `w-panel`/`--spacing-panel` exists anywhere in `src/` | minor (spec inaccuracy, caught before implementing) | Verified the spec's claim against `globals.css` rather than trusting it, per the standing rule that specs are drafts (this matches the phase-0 record that `w-panel` was declared but never applied, and deleted rather than migrated) | fixed — used Tailwind's own `sm:max-w-lg` (512px) instead of reviving a second bespoke token; spec corrected in place |
| 83 | The spec literally specifies `Cache-Control: immutable` for `/api/jobs/[id]`. A live job requisition's description text CAN change between harvests while its stable id stays the same (a company editing their JD), so `immutable` on a versionless URL would let a browser serve stale content forever, even past a hard refresh | medium (would have been a real, silent staleness bug) | Reasoned from first principles about what can actually change for a stable id across harvests, rather than implementing the spec's header literally | fixed — used an ETag built from `` `${buildId}-${id}` `` plus `Cache-Control: private, max-age=3600, must-revalidate`, verified live: a matching `If-None-Match` returns 304 |
| 84 | `container.querySelector('[data-slot="skeleton"]')` returned nothing in `role-sheet.test.tsx` even while the skeleton was genuinely rendering | minor (test-authoring, caught before the suite was trusted) | A throwaway probe dumping `container.innerHTML` showed it empty — Base UI's Dialog/Sheet portals its content to `document.body`, entirely outside React Testing Library's local `container` | fixed — switched all portal-content DOM queries in `role-sheet.test.tsx` from `container.querySelector` to `document.querySelector` |
| 85 | Mutation-testing `use-job-detail.ts` found two assertions that could not fail: removing `controller.abort()` from the effect cleanup didn't fail the "does not surface a cancelled request as an error" test (it only checked `status !== "error"`, trivially true if nothing ever settles); removing the `if (!res.ok) throw` check didn't fail the "reports an error status" test (the mock response had no `.json()` method, so calling it threw regardless of whether the real check existed) | medium (both were structurally incapable of catching the bug they existed for) | Deliberately broke each piece of logic and confirmed the existing test still passed, per the mutation-testing discipline used throughout this project | fixed — asserted `firstSignal.aborted === true` directly on the captured `RequestInit.signal`, and gave the mock response a real `json: () => Promise.resolve({error:...})`; both mutations now correctly fail |
| 86 | Mutation-testing `role-sheet.tsx` found the "renders nothing when job is null" test could not fail: forcing `<Sheet open={true}>` (breaking the real `job !== null` binding) still passed, because the test checked for TEXT absence, and the component's own inner `{job ? content : null}` ternary hides that same text regardless of the Sheet's real open state | medium (same class as #85 — the check couldn't catch the risk it was written for) | Mutation-tested the `open` binding directly; confirmed via two probe tests that Base UI fully unmounts `[data-slot="sheet-content"]` (not just CSS-hides it) when `open={false}` | fixed — rewrote the test to check the Sheet content ELEMENT's presence/absence across an open→close rerender, which only the real `open` prop can produce; mutation now correctly fails |
| 87 | `@tanstack/react-virtual` reads the scroll container's `offsetHeight` once, synchronously, to compute its initial visible range — jsdom defaults this to 0 with no `ResizeObserver`, so a real-DOM render of `JobsTable` (added to test the row-click wiring) silently produced zero rendered rows | medium (a real testing-environment limit, same family as #78/#81) | The row-click test asserted `rows.length > 0` and got 0 — traced to `virtual-core`'s `getRect()` reading `offsetWidth`/`offsetHeight` off the container | worked around — overrode `HTMLElement.prototype.offsetHeight` to a nonzero value for the duration of the new `describe` block only, via `beforeAll`/`afterAll`, so other tests in the file are unaffected |

## Phase 8b — the role tab

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 88 | 8a's `route.ts` doc comment claims the "slim row payload deliberately omits" `fitc`/`pric`/`start`/`startx`. `getJobs()` returns `jobs.json`'s rows completely unmodified, and that file already carries all four fields on every row — only `desc` (which lives in the separate `descriptions.json`) is actually absent client-side | minor (a stale/inaccurate comment, not a functional bug — the duplicated bytes are a few hundred per request) | Checked `Object.keys()` on a real row from `database/harvest/jobs.json` before assuming the route comment's claim, rather than building the Role tab around waiting on the fetch for data already in hand | fixed — `role-tab.tsx` reads `fitc`/`pric`/`start`/`startx` straight off the `job: JobWithStatus` prop (synchronous, no skeleton needed), not off `useJobDetail`'s response; only the description text still waits on the fetch. 8a's route/hook left unchanged — the duplication is harmless and touching already-shipped, tested code for a few hundred bytes was not worth it |
| 89 | The spec's "Done means" claims "the fit components sum to the displayed fit." `score.py` computes `fit = min(100, tot)` — on 116 of the current 841 rows (13.8%), the eight `fitc` values sum to MORE than the displayed `fit` because the total was capped | medium (would have shipped a breakdown that visibly doesn't add up, on over 1 in 8 rows, with no explanation) | Summed `fitc` against `fit` across the real harvest file before trusting the spec's claim: `rows.filter(r => sum(r.fitc) !== r.fit).length === 116`, all 116 with sum > fit | fixed — the fit breakdown shows the raw sum alongside the capped total with an explicit "capped at 100" note whenever they differ, instead of asserting they always match |
| 90 | `new Date("2026-07-15").toLocaleDateString(...)` prints "July 14, 2026" in `America/New_York` — a `YYYY-MM-DD` string parses as UTC midnight, and formatting it then renders in the local zone, shifting west-of-UTC dates back one day | medium (would have shown every Posted date one day early for any reader west of UTC) | The new `role-tab.test.tsx` date-formatting test failed against the literal `new Date(job.postedISO)` implementation before this was caught, run under the host's real `America/New_York` zone | fixed — split `postedISO` into y/m/d and built the `Date` from those numeric parts (`new Date(y, m-1, d)`), which constructs it in local time directly with no UTC leg to shift |
| 91 | The spec's "23 archive rows" (for the corpus-note suffix) doesn't match `origin === "corpus-archive"`, which is 26 rows in the current harvest and entirely disjoint from `alsocorpus` (23 rows, 0 overlap) — two different concepts share confusingly similar names: `origin` is about where a ROW came from (no live posting exists), `alsocorpus` is about whether a LIVE row also happens to be one of the 49 JDs personally screenshotted | minor (would have been a silent wrong-field bug — right count, wrong 23 rows) | Counted both fields separately against `database/harvest/jobs.json` before picking one; the count match (23 = 23) confirmed `alsocorpus` is what the master plan's own "Judgement calls" section meant, not `origin` | fixed — `role-tab.tsx` reads `job.alsocorpus`, not `job.origin` |
| 92 | The spec's literal `max-w-[64ch]` for the description text failed audit check 27 (no undocumented arbitrary values) | minor (spec would have introduced new design-system drift) | `pnpm run audit` after building, per the standing pre-commit gate sequence | fixed — used Tailwind's own `max-w-prose` (65ch, the same value phase 0's migration already moved every other prose block to), one character off the spec's figure, the same call 8a made for `w-panel` |

## Phase 8c — the company tab

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 93 | The spec's "Then open design roles" section, if built on `company.n_roles`, would print an OPEN-roles number that is actually all-time: `gendata.py:59` sums every row ever harvested for that company (`sum(1 for x in rows if x["company"]==k)`), live or closed, with no `live` filter | medium (would have silently mislabelled closed reqs as open — small in magnitude today at 16/841 closed, but wrong on principle and would grow) | Read `gendata.py`'s own line computing `n_roles` before trusting the field's name, rather than assuming a field called `n_roles` on a company only counts what's currently live | fixed — `company-tab.tsx` filters the full board (`jobs` prop, threaded down from `JobsPage` → `JobsView` → `RoleSheet`) by `co === job.co && live === "live"` instead of reading `company.n_roles`, and lists the actual titles rather than a bare, possibly-wrong count |
| 94 | `companies.json` is eagerly shippable (75KB raw, ~304 rows, nothing like `desc`'s 4.8MB) but was not yet wired into `/jobs`' data flow at all — `JobsView`/`RoleSheet` had no way to look a company up by name | minor (missing plumbing, not a behavioural bug — caught before any code assumed it existed) | Checked `companies.json`'s size before deciding whether it needed the same lazy-route treatment as `desc` (8a) — it doesn't, by two orders of magnitude | fixed — `getCompanies()` (already existed) is now called alongside `getJobs()`/`getFacets()` in `JobsPage` and threaded down as a plain eager prop; no new API route, no loading state, unlike the genuinely-lazy `desc` fetch |

## Ad-hoc — UI polish pass on `/jobs`, direct user report (2026-09-16)

Not tied to a phase — the user looked at the live board and reported six things that felt
unpolished. Two turned out to be real, previously-unnoticed defects in already-`✅` phases (7a's
virtualisation and 5b's filter bar); logged here for the same reason every other defect is.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 95 | `/jobs`' page wrapper used `h-[calc(100dvh-13rem)]` — a guessed constant for the header/filter-bar/chips/sort-bar height, already flagged as fragile in 7a's own comment ("changes with how many filter chips happen to be showing"). Whenever the real chrome was shorter than 13rem, the table got less room than the page actually had, visible as a table stopping short with dead space below it | medium (the table was usably short, not broken, but well under the space actually available) | Direct user report: "the table used to take full height... now only six or seven rows can be seen" | fixed, in two attempts — see #101 for why the first one was wrong |
| 101 | **The first fix for #95 (`h-full`) was itself a regression, caught by the new Playwright screenshot tooling before it shipped.** Reasoning that `<main>`'s `flex-1` inside a `min-h-dvh` container would give `h-full` a genuine, definite height to resolve against turned out to be wrong: a `min-height` on a distant ancestor doesn't count as "definite" for percentage resolution through an intermediate flex-grow layer, so `<main>` fell back to sizing itself by its own content instead of the viewport. Measured, not theorised: a full-page screenshot came back **28,138px tall**, and the virtualizer — seeing that as the "available" height — rendered ~600 rows instead of ~20 | high (would have shipped a fix that silently made the exact bug it was fixing much worse, invisible without an actual screenshot) | This is the first defect this project caught via the new `scripts/screenshot.mjs` (Playwright) rather than a live browser or a human — see the tooling note below | fixed — `h-dvh` instead of `h-full`: a real viewport unit needs no ancestor to resolve against, the same property that made the ORIGINAL 13rem-calc reliable, just without a guessed constant this time. Re-measured after the fix: page height 900px (exactly the viewport), 23 rendered rows |

**Tooling added alongside this pass: `scripts/screenshot.mjs` (Playwright, headless Chromium).** The Chrome extension this project relied on for live visual checks never connected all session — an enterprise Claude account can't complete its sign-up flow, not a transient failure. Playwright needs no account, no extension, and no browser at all beyond what it downloads itself, so every future phase's visual verification runs through this instead. It also finally delivers on something the ORIGINAL master plan asked for and never had the tooling to do: "screenshot diff... and look at them" (its own check 27). Bug #101 above is the first concrete payoff — a regression a live human glance would have caught in two seconds was invisible to every other gate (typecheck, lint, 365 tests, the design-system audit, and a production build all stayed green through the entire time the page was 28,138px tall).
| 96 | Every table header cell relies on the stock `TableHead`'s `align-middle` class (`vertical-align: middle`) for vertical centering. 7a's virtualisation override sets every row to `display: flex`, and once a table-cell-display element becomes flex-participating, browsers force its used display to `block` — `vertical-align` is then a no-op, and flex's own default (`align-items: stretch`) stretches the box without recentring its content, leaving everything flush to the top | medium (silent since 7a shipped — a structural check can't catch a CSS property becoming inert) | Direct user report, then traced to the exact CSS mechanism rather than patched by guess | fixed, in two attempts — see #102 for why the first one only fixed the body rows |
| 102 | **The first fix for #96 (`alignItems: "center"` on the header ROW) did nothing for the header, and the user correctly reported the visual bug was still there.** Root cause of the miss: stock `TableHead` carries an explicit `h-10`, so every header cell is ALREADY exactly the row's own height — there is no leftover space at the row level for `align-items` to redistribute. The actual top-aligned content is one level deeper, inside that now-fixed-height cell, where the sort button sits in normal block flow. (The body-row half of the same fix WAS correct: `TableCell` has no fixed height, so cells there genuinely vary in height and the row-level centering has real space to work with.) | medium (shipped, reported as unfixed, user had to say so a second time) | Direct user report ("the header aligned visual fix is still not done"), then measured rather than re-guessed: a probe found the sort button's top/bottom gaps inside its cell were 0px/20px — flush to the top, unchanged | fixed — `display: "flex", alignItems: "center"` moved onto the `TableHead` itself (not just its parent row), with `justifyContent: "flex-end"` replacing `text-right` for numeric columns (a flex item's position comes from `justify-content`, not `text-align`, once the parent is `display: flex`). Re-measured: every header cell's content now sits at an exactly equal 10px/10px top/bottom gap |
| 97 | The stock `Table` component always wraps its `<table>` in its own `overflow-x-auto` div (not reachable through `Table`'s props). `jobs-table.tsx` nests that inside a second, custom `overflow-x-auto`/`overflow-y-auto` scroll region for the virtualiser. Because the virtualised body is very tall, the INNER wrapper's horizontal scrollbar renders at the bottom of its full (mostly off-screen) content box — nowhere near the visible viewport | medium (horizontal scrolling still worked via drag/trackpad; the scrollbar affordance just never appeared where a user could see it) | Direct user report: "the horizontal scroll bar should be visible... but no horizontal scroll bar shows up" | fixed — `[&>[data-slot=table-container]]:overflow-visible` on the outer scroll div disarms the inner wrapper's own overflow (can't hand-edit `ui/table.tsx`, it's CLI-managed stock), consolidating both scroll axes onto the one container sized to the actual visible viewport |
| 98 | The Seniority cell's "titled X" mismatch line (`sen` vs `tsen`) was a deliberate callout from an earlier phase, added specifically to surface "6 of 10 senior-titled reqs ask for 3-5 years" on the board itself. Looking at the real rendered table, it reads as restating the same word the adjacent Role column already shows literally | low (a considered product decision from a review, not a correctness bug) | Direct user report, cross-checked against the earlier design rationale before removing it (a deliberate reversal, not an oversight) | fixed — line removed; years now always render on Seniority's own second line rather than beside `sen`, matching the Location cell's existing loc/workplace convention instead of being the one cell that didn't follow it |
| 99 | The Fit cell paired its number with a 3px meter bar. The user's requested replacement — a green(high)-to-red(low) gradient on the number — would have reused red and green outside their one reserved meaning each elsewhere in this system (`--destructive`→`rejected`, `--success`→`offer`), and a multi-hue ramp on a sequential (non-polar) value is the specific anti-pattern this project's own colour methodology, and general CVD accessibility guidance, warns against for ordered magnitude data | n/a — a design trade-off surfaced before building the literal request, not a bug | Flagged to the user directly rather than silently implementing or silently overriding; user chose the compliant alternative | fixed — bar removed; `fitClass()` steps text weight/opacity (`--foreground`/`--muted-foreground` only, the same tokens `FRICTION_CLASS` already uses) at the 60-point default-filter threshold, mirroring `priority.tsx`'s own "presence, not hue" ramp; applied to both the table cell and the detail panel's Fit row for consistency |
| 100 | The fit filter's `Slider` was `w-32` (128px) for a 0-95 range in steps of 5 — cramped relative to its 20-step range | low | Direct user report: "that slider is too short horizontally" | fixed — widened to `w-48`, matching the search input's width |

## Phase 9a — action, provider, optimistic

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 29 | **(Closed here — was the last item in the Open table.)** All routes prerendered as **static**, reading harvest data at build time. Fine under `pnpm dev`; under `pnpm build && pnpm start` a later `pnpm refresh` would never appear — and from this phase on, neither would a status you set | medium | Deferred to `phase-9` by the Open table's own Owner column, on the reasoning that "status mutations make these routes dynamic anyway". That turned out to be wrong in the detail: reading a file in an RSC does NOT opt a route out of prerendering in Next 16, so it needed a real fix, not a side effect | fixed — `export const dynamic = "force-dynamic"` in the ROOT layout, so it applies to every segment below rather than being a line each new page must remember. Verified by the build's own output: every route flipped from `○ (Static)` to `ƒ (Dynamic)` |
| 103 | The spec names `src/lib/use-status-store.ts`, but the module has to export a React provider, so it contains JSX and must be `.tsx` — the `.ts` extension fails to compile | trivial (spec typo, caught immediately) | `pnpm exec tsc --noEmit` on the first write | fixed — created as `use-status-store.tsx` |
| 104 | The spec specifies `GET /api/state/seq` for cross-browser sync and describes the behaviour "on change, fetch the few-KB state" — but never names the endpoint that serves that state, and none existed | minor (an incomplete spec, not a wrong one) | Tracing the poll path end to end before building it, rather than implementing only the endpoint that was named | fixed — added `GET /api/state` alongside it, read-only and `no-store`. Deliberately GET-only: every write stays on the single server action that holds the lock, since a second write path is a second place to forget it |

## Phase 9b — the status control

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 105 | **Setting a status scrolled the board back to the top** — the exact thing phase 9's own acceptance test forbids. 7b made the scroll-reset signal the filtered `data` array's identity, on the reasoning that it changed only when `filters`/`bits` changed. Merging status into rows (9b) also produces a new array, so every status change looked like a new filter | high (broke the phase's headline acceptance criterion, in the phase that introduced it) | The live Playwright acceptance run, measuring `scrollTop` across a real click: `before=901 after=0`. **No unit test could have caught it** — jsdom has no scroll physics (#81), and the hook was behaving exactly as written; the bug was in which signal it was handed | fixed — `JobsTable`'s `data` prop became an explicit `resetScrollOn`, and `jobs-view.tsx` passes an object memoised on `filters` and `bits` alone. Re-measured live: scroll held at 900 through open → status write → close, while a filter change still resets to 0 and the hook still never fires on a sort |
| 106 | With 9b's real `StatusSelect` at the top of the role tab, the panel showed the status TWICE — once in the interactive control, once in the `<dl>`'s Status row underneath | low (redundancy, same class as #98's "titled senior") | A test failure, not a review: `getByText("untouched")` started matching two elements. The duplication was the actual bug, so the component changed rather than the query | fixed — dropped the `<dl>`'s Status row, since the control above it is now the authoritative display. The corpus provenance that row also carried is a fact about the row's ORIGIN rather than its status, so it became its own `In your corpus` row, skipped on the 818 rows where it is false |
| 107 | Any component tree containing `StatusSelect` became unimportable outside a server-component graph: the store imports the server action, which imports the `server-only` barrel, so `role-tab.test.tsx` and `role-sheet.test.tsx` failed to load at all — and a test for a one-line `.map()` would have needed a server action mocked | medium (a real coupling, not just a test annoyance — it would have spread to every future test touching this tree) | The full suite after wiring 9b: "2 failed | 24 passed" where the two were whole FILES failing to collect, not assertions | fixed two ways — the pure helpers (`statusMapOf`, `mergeStatus`, `shouldAdopt`) moved to `status-merge.ts`, which imports nothing at runtime (the same discipline `patch.ts` follows), so `jobs-view.tsx` and the collision tests reach them without touching the action. The two component tests mock the action explicitly, which they should anyway: a component test must never write to the real database |
| 108 | Playwright's `[data-index]` selector, used to find table rows, also matches Base UI's **slider thumb** (`data-slot="slider-thumb"` carries `data-index="0"`) — and the thumb comes first in the DOM, so every "click the first row" step was clicking a 12×12 element in the filter bar | minor (test harness only, but it silently invalidated a whole acceptance run) | The acceptance script timed out waiting for the sheet; dumping the matched element's bounding box showed `12×12 at y=216`, above the table | fixed — the live checks select `tr[data-index]`. Worth remembering for any future Playwright work against this table |
| 109 | **A test-harness artifact that looks exactly like an app bug**: Playwright auto-scrolls a target into view before clicking, and the virtualiser renders ~10 rows of overscan ABOVE the viewport — so "click row nth(3)" scrolled the container by roughly one viewport height, which read as the detail sheet stealing the table's scroll position | medium (I reported it as a real bug mid-investigation before measuring further) | Measured the jump against four different starting offsets: the landing spot was not absolute (0, 273, 1621, 5689) but a consistent ~500px UPWARD shift — i.e. something scrolling a row into view, not a reset. Re-running against a row verified to be inside the visible rect gave `before=900 afterOpen=900 afterWrite=900 afterClose=900` | not a bug — harness corrected to pick a genuinely visible row. Two hypotheses were tested and eliminated first (Base UI's scroll lock: setting `body{overflow:hidden}` by hand left `scrollTop` at 900; and `modal="trap-focus"`, which skips the page-scroll lock entirely and changed nothing) |

## Phase 9c — the pipeline view

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 110 | Each status group renders its own `<table>`, and the stock `Table` uses AUTO layout — so every group sized its columns from its OWN rows and the page read as ragged, with Company starting at a different x in each group | low (purely visual, and invisible to every assertion about content) | Looked at the screenshot. Then measured it: the header x-positions differed per group, which is the check that now proves the fix (`[239,279,439,639,815,943,1055,1151]`, identical across all six groups) | fixed — `table-fixed` on each group's table, which is also what makes the explicit header widths mean anything at all under auto layout |
| 111 | Deleting `database/state.json` by hand does NOT clear the running dev server's state: `readState()` memoises on a `globalThis` key that deliberately survives HMR, so the server kept serving a seq-2 snapshot from a file that no longer existed | n/a — correct by design, but a real trap when verifying | A live `/pipeline` check rendered a tracked role while the disk was empty; `/api/state/seq` still said `{"seq":2}` | not a bug. The memo is only invalidated by writes through `applyPatches`, and the design's own position is that the log is the database and the snapshot is a cache. Worth knowing: after clearing state files by hand, restart `pnpm dev` before trusting a live check (`pnpm run verify` is unaffected — it reads through `readStateFresh`) |

## Ad-hoc — visual and operational sweep after phase 9 (2026-09-16)

Every route × {1440, 1024} × {light, dark} = 28 combinations, checked for non-200s, console
errors, hydration mismatches, horizontal page scroll, content overflowing its own box, invisible
text and `<h1>` count. Promoted to `scripts/visual-sweep.mjs` (`pnpm run sweep`) so it is
repeatable rather than a one-off, and four real bugs came out of the first run.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 112 | **The table's columns summed to 1420px against 1168px of available space at 1440px** — so five of eleven columns were reachable and `Fit` and `Status`, the two most decision-relevant and the entire point of phase 9, sat off screen behind a scrollbar. At 1024px only four columns were visible | medium (the board's two most important signals were hidden by default, immediately after the phase that made them matter) | `pnpm run sweep` reported the table box overflowing its container at BOTH widths; the screenshot showed which columns were lost | fixed — retuned to sum to exactly **1159px**, which fits 1168. Four of the trims were things that had stopped being true: `status` was sized 130px for a label the table never draws (it renders icon-only), `live` 90px for a cell that is empty on 825 of 841 rows, `fit` 80px for the meter bar removed in #99, and `days` 140px inherited from Deadline when the two merged in 3c |
| 113 | Trimming those widths then broke the HEADERS: each carries a 12px sort chevron plus a 4px gap, which on the narrowest columns is most of the budget. `Status` truncated to "S…", and `P` and `Live` rendered a sort arrow with no readable label at all | low (introduced by the fix above, and caught before commit) | Two more screenshot rounds, then measured directly: `scrollWidth > clientWidth` on each header's own text span | fixed — `status` 56 → 76, `pri` 40 → 52, `live` 56 → 64, reclaimed from `t`/`loc`/`days`. All eleven headers now measure un-truncated, and the total still sums to 1159 |
| 114 | `/pipeline` at 1024px crushed the Role column to roughly a badge's width: the explicit widths summed wider than the available space, and under `table-fixed` the overflow came out of the one `auto` column | low | The sweep flagged five `SPAN.flex min-w-0 items-center gap-1.5` boxes overflowing (33>24) | fixed — widths trimmed so they sum to 472px without Location and Note, leaving Role ~280px at 1024px; both of those columns now wait for `xl`, being the two widest and the two least needed to recognise a row |
| 115 | **A hydration error on every page load for anyone who had ever clicked the theme toggle.** The component already guarded its icon and its visible label behind a `useIsHydrated()` flag — but not its `aria-label`, which always interpolated the theme name. The server renders "System", so with any persisted theme that one ATTRIBUTE mismatched | medium (a console error on every load, and a permanent mismatch masks the genuine ones a check would look for) | Noticed as a stray diff in the dev-server log, then reproduced deliberately: `localStorage.setItem("theme", "dark")` before load, in a fresh context | fixed — the `aria-label` is gated on the same flag as the other two. Verified across persisted `dark`, `light` and none: no mismatch in any, and the label resolves correctly after mount |

**What the sweep found clean**, which is worth recording as much as the bugs: no non-200s, no
console errors or warnings on any route, no invisible text, exactly one `<h1>` per route, no
page-level horizontal scroll anywhere, dark mode correct on all seven routes at both widths
(never actually looked at before this pass), and every one of 14 tabbed controls showing a
visible focus ring with the skip link first. Page padding is identical across all seven routes,
and the three routes with bespoke headers (`/jobs`, `/method`, `/system`) use classes identical
to the shared `PageHeader` — `/jobs` differs by 8px of bottom margin, deliberately, for its
fixed-height flex layout.

**Two things left as observations rather than changed**, because they are judgement calls rather
than defects: a sort still drifts scroll by ~200px (the virtualiser re-measures rows of differing
height at the new offset — much milder than the reset #105 fixed, and inherent to
`measureElement`), and the detail panel's status control scrolls out of view once you read down
the description, which would argue for hoisting it into the sheet header.

> **Update, during the post-plan review (2026-09-16):** the second of these was revisited with no
> further phase left to own it, and fixed — see #142 below. The first (sort scroll drift) remains
> an accepted, documented limitation: it is inherent to `measureElement` re-measuring
> variable-height rows at a new offset, materially milder than #105, and a proper fix would mean
> tracking a specific anchor row's position through a re-sort rather than a raw pixel offset — a
> real feature, not a bugfix, and out of scope for a review pass.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 142 | The detail panel's status control lived inside `RoleTab`'s own scrollable body, so reading down a long description scrolled it out of view — the one control this whole panel exists to make easy to reach stopped being reachable exactly when you were deep enough into the posting to want it | minor (a real papercut on a core interaction, previously deferred as a judgement call rather than a defect) | Revisited during the post-plan code review, since no further phase remained to own it | fixed — moved into `RoleSheet`'s own `SheetHeader`, which sits above both tabs' `overflow-y-auto` regions and is shared by both, so the control now also survives switching to the Company tab and back. 3 new tests in `role-sheet.test.tsx` lock this (header presence, survives a tab switch, exactly one combobox on the page — proof `RoleTab` does not still have its own); verified live: scrolling the description 400px down and switching tabs both leave the control visible and unchanged |

## Phase 10a — export snippet and import dry run

The spec cites prototype line numbers so none of it has to be re-derived. Every claim was checked
against the actual files anyway, per the standing rule — and four were wrong or incomplete in ways
that would have silently misfiled real progress.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 116 | **The spec omits the `s:` prefix on job keys.** The real key is `arsh.jobs.v1.s:<company>\|<title>` (`jobs.html:1066-1067`: `lsGet("s:" + key(j))`), not `arsh.jobs.v1.<key>` | high (every job key would have fallen through to "unrecognised" — the importer would have reported success while migrating zero job progress) | Read `jobs.html:1062-1067` before writing the matcher rather than trusting the spec's summary | fixed — `JOB_KEY = /^arsh\.jobs\.v1\.s:(.+)$/`, with the omission noted at the constant. The bare remainder is what `oldkeys.json` is keyed by, which `import_harvest.py:121-126` builds with the same whitespace-collapsing normalisation (deliberately in Python, because JS and Python disagree on Unicode `\s`) |
| 117 | **`post.set` could not carry a date, so importing posted ideas would have stamped the import date** over the one fact the field records (`social.html:822-824` stored the day you actually posted). The spec forbids exactly this but the patch union had no way to comply | high (would have overwritten every posting date with "today" and looked like a clean import) | Traced the write path end to end before mapping the family: `post.set` had only `{id, done}`, and the reducer's `dateOf(ctx.now)` is right for a click and wrong for a replay | fixed — added an optional `at` to `post.set`, mirroring how `job.applied` already sits alongside `job.status`'s auto-stamp. An EXISTING record is still never rewritten, so an import cannot clobber a hand-set date and a click cannot clobber an imported one. Four tests in `patch.test.ts` pin that down |
| 118 | The spec says a hand-added idea's real fields are `title`, `why` and `li`. In fact `addIdea` writes a CONSTANT into `why` for every idea — `"Your own. Written down before it evaporated."` (`social.html:1035`) — and `li`/`x` start empty, with no edit path anywhere in the file (every other `.why`/`.li` reference is a read) | medium (would have imported boilerplate into `state.json` as if the user had written it) | Grepped for every `.why`/`.li` write in the prototype and found none after creation | fixed — `why`/`li` are carried only when non-empty AND different from the creation constant, so a hand-edited store loses nothing and an untouched one gains no invented prose. The count of skipped render-time defaults is reported |
| 119 | The spec's table says social `done` holds `{at, note}`. It never does: `setDone` writes `{at}` only. The spec was copying the prototype's OWN comment at `social.html:818`, which is inaccurate about the code three lines below it | low (harmless here, but the note field cannot be expressed by `post.set` at all, so believing the spec would have meant either a schema failure or a silent drop) | Compared the comment against the write | fixed — `{at}` is the expected shape; an unexpected field on a posted record is reported with its value rather than dropped, since a hand-edited store could have one |
| 120 | A second `--write --merge` run re-applied all 17 patches, bumping `seq` 17 → 34, refreshing every `updatedAt` and appending 17 log lines that changed no value. My own refusal message claimed "an unchanged value is a no-op", which the reducer cannot deliver: `writeJob` stamps `updatedAt` on every write, so an identical status still produces a different record | medium (not data loss, but log churn, an `updatedAt` that lies about when you last touched a role, and a message that overstated the guarantee) | Ran the re-import and diffed: `state.json` differed and `seq` had doubled | fixed — `isRedundant`/`partitionRedundant` compare only meaningful fields and skip what the state already says. Re-verified: a second run reports "0 patches to apply, 17 skipped", and `state.json` and `changes.jsonl` are byte-identical afterwards. Re-running is an EXPECTED path — the export snippet tells you to run it in every browser profile — so silence on the second run is the correct behaviour, not a nicety |

**Verified live, against real harvest keys** (a fixture built from `oldkeys.json`, including a real
2-way Stripe collision and a deliberately absent requisition):

- the spec's own check passes — `md5` of both `state.json` and `changes.jsonl` is unchanged by a
  dry run, and on a fresh database neither file is even created
- an `applied` status with no date imports with NO date: the log shows the auto-stamp at seq 5 and
  the correcting `job.applied null` at seq 6, so nothing was invented
- an `applied` status WITH a date keeps `2026-08-03`, not today
- a posted idea keeps `at: 2026-08-12`; one with no usable date is imported and disclosed
- the real collision group applies nothing and lands in `import-pending.json` for 10b
- `--write` without `--merge` over existing progress refuses and exits non-zero
- **the replay invariant survives the import**: "34 record(s) rebuild the snapshot exactly", with
  all 34 lines carrying `actor: "import"` — which is 10c's headline assertion, already holding

---

## Phase 10b — the resolution UI

The phase's own risk is narrow and named in the spec: `"all of them"` is the one button that can
write a claim you never made. All three defects here are mine, and the first is the kind that
looks like nothing is wrong — the state stays correct, you just lose the record of what you
decided.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 121 | **Re-running the import erased every answer given at `/import`.** 10a wrote `import-pending.json` unconditionally with `resolvedAt: null` on every entry, so a second `--merge` run resurrected all 41 questions and destroyed the record of which requisition each record had been assigned to | high (no state damage — the patches are idempotent and the statuses survive — but `import-pending.json` is git-tracked precisely because it is the only place the decision is recorded, and re-running is an expected path, since the export snippet tells you to run it once per browser profile) | Ran the importer twice with a real export and diffed the pending file after answering one item in the browser | fixed — `mergePending` in `import-legacy.ts` (pure, 6 tests, 2 mutations caught) carries an existing answer across a re-run, records a `--fanout-statuses` resolution AS an answer, and never drops a key that has left the harvest. Re-verified live: after a real click, a second `--write --merge` left `state.json` at the same seq, appended no log lines, and produced a byte-identical pending file |
| 122 | **`/import`'s lede claimed "44 groups" of collided requisitions.** The harvest on disk has **41 groups covering 93 rows, 52 of which lose their own record** — the plan's 44/101 was measured against an older 860-row harvest, and this one has 841 | medium (a hardcoded figure on a user-facing page, contradicting the file it describes, that would drift again on every re-harvest) | Counted the groups in `oldkeys.json` while building a fixture for the CLI check, and noticed the number did not match the copy I had written | fixed — the page counts them from `getOldKeys()` at render time and states both numbers, with a fallback sentence for a harvest that has no collisions at all. The comment in `import-legacy.ts` now cites the measured figure and says where the plan's came from |
| 123 | Candidate rows spanned the full 1440px viewport, leaving ~900px of nothing between "New York, New York" and its `This one` button | low (a decision page where the label and the control it belongs to are hard to associate) | Playwright measured the label→button gap; only visible in the screenshot, as with #101 | fixed — the item list is capped at `max-w-5xl` (gap 529px → readable), with a comment on why this page is capped while `/jobs` and `/pipeline` stay full-width: sized columns are what make a table scannable, and these rows are label-plus-button pairs instead |

---

## Phase 10c — apply and verify

This phase's own job is to run the real import against a live database and confirm the "Done
means" list actually holds. Doing exactly that — importing while the site is already open, which
is the workflow the spec itself describes — surfaced the most severe bug in the project so far.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 124 | **An already-running `next dev` server never saw a write made by another process — forever, with no error.** The CLI importer wrote `state.json` to seq 4 on disk; `/api/state/seq` on the server that had been running since before the import kept returning `{"seq":0}` indefinitely, and `/jobs`/`/pipeline` kept rendering an empty board. `readState()`'s `globalThis` memo (`state.ts:92-98`) had no invalidation at all — `if (m.state) return m.state` — so the ONLY thing that ever refreshed it was a same-process `applyPatches()` call. `/api/state/seq`'s own doc comment says `force-dynamic` exists so "a cached answer here would report a stale seq forever, which is precisely the bug this endpoint exists to avoid" — but `force-dynamic` only defeats Next's route cache; it has no effect on a module-level memo, so the endpoint was making exactly the claim its own comment says it prevents | severe (this is the project's central promise — "open `/jobs` in a browser you have never opened the prototype in; your imported progress is there" — silently false for the one workflow 10c exists to verify: run the CLI import while the app is already open. No restart, no error, no log line; the board just quietly never updates, indistinguishable from the import having failed) | Reproduced deliberately per the process rule "probe after the gates go green": started `next dev`, confirmed `seq 0`, ran the importer as a separate process against the same `database/`, and polled the still-running server rather than assuming a fresh browser tab would show fresh data | fixed — `readState()` now stats `state.json`'s mtime on every call (`currentMtime()`, mirroring the same pattern `harvest.ts` already uses for `meta.json`) and only trusts the memo when the mtime is unchanged; both write paths (`applyPatches`, `checkIntegrity`) record the post-write mtime so a same-process call still hits the cache. Two tests pin it down, one of them writing directly to the state file to simulate "a process other than this one," and 2 mutations of the fix were confirmed to fail it. Re-verified live end to end: killed the dev server, cleared the database, restarted it, ran the importer as a separate process, and confirmed the running server's `/api/state/seq`, `/api/state`, `/jobs` and `/pipeline` all picked up the write with no restart |

---

## Phase 11a — row keyboard navigation

No shipped defects. One suspected bug, investigated and found to be correct behaviour rather
than logged as fixed — recorded anyway, per the standing rule that a wrong hypothesis caught
before it became a false bug report is worth as much as a real one.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 125 | **Suspected, not real:** `End` in a live Playwright check landed on row 599, not row 840 — looked exactly like an off-by-one against the 841-row harvest | n/a (my own wrong assumption while verifying, never shipped) | The default filters (`fit ≥ 60`, `live`) pass **600 of 841** roles — the same number the master plan's own "measured facts" table names for the OLD 860-row harvest's default view. `End` correctly targets `rowCount - 1` of the FILTERED set, which is exactly what `activeIndex + 1` clamping against `rows.length` (not the harvest's 841) is supposed to do. Confirmed by reading the on-page "N of 841 roles" count before concluding anything was wrong | not a bug — `pinned` by the mocked-scrollToIndex unit test in `use-row-keyboard-nav.test.ts`, which asserts `End` targets `rowCount - 1` regardless of what `rowCount` happens to be that render |

**Also confirmed, not a defect:** the accessibility layer this phase adds — `role="grid"`,
`role="row"`, `role="gridcell"`, `role="columnheader"` — is *necessary*, not decorative. Every row
and cell in this table is `display: flex`/`grid` (the virtualisation trick from 7a), and a browser
drops a `<tr>`/`<td>`'s implicit table-part ARIA role the moment its CSS `display` value stops
being a table value. Without the explicit roles, the whole board would present to a screen reader
as an unstructured pile of `div`s regardless of the semantic `<table>`/`<tr>`/`<td>` tags underneath.

---

## Phase 12a — the fit histogram

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 126 | **The spec's literal colour assignment (`--chart-1` above the threshold, `--chart-4` below) inverts the chart's own claim in dark mode.** `--chart-1` (lightness 0.87) and `--chart-4` (0.371) are IDENTICAL values in `:root` and `.dark` — measured directly via `getComputedStyle` on a rendered bar, not assumed. On white, `--chart-4` is the high-contrast/bold one and `--chart-1` nearly disappears; on near-black, that is exactly reversed. A flat `color:` assignment following the spec literally would make "at or above threshold" (what survives the cut — the thing the chart should emphasise) the FAINTEST bars on the page in dark mode, and "below" (excluded) the brightest | medium (a chart that argues the opposite of its own claim in one of two supported modes, never caught by any structural check — `isAnimationActive`, dual-axis and raw-colour audits all stayed green through it) | Read the actual token values in `globals.css` before wiring the config (the spec cites tokens by name only), noticed both were declared identically in `:root` and `.dark`, then confirmed empirically with a live screenshot in both modes rather than trusting the reasoning alone | fixed — `ChartConfig`'s `theme` field (not a flat `color`) swaps which literal token backs "above" vs "below" per mode, so the SET of two lightness values used never changes but which semantic role gets the bold one does. This is the same class of bug 13b's own dark-mode pass already found once, in the priority ramp, for the identical underlying reason: an ordered pair of absolute lightness steps does not stay correctly ordered against a background that itself inverts |
| 127 | The spec's own claim ("the visual split at 60 accounts for the 240 excluded rows") is stale — measured against an 860-row harvest. The current 841-row harvest excludes **225** at the default threshold (825 live rows, 600 pass fit ≥ 60) | minor (a number in the plan, not shipped anywhere) | Computed directly from `database/harvest/jobs.json` before writing the `Figure` claim text, per the standing rule to verify a plan's numbers against the harvest rather than repeat them | fixed — the claim line computes and states the number at render time (`countExcluded`), the same fix pattern bug #122 used for `/import`'s stale "44 groups"; the phase spec's own annotation below cites the measured figure |
| 128 | `ChartTooltipContent`'s `labelFormatter` receives an unusable `value` for a chart whose `config` keys ("above"/"below") don't match the `Bar`'s own `dataKey` ("count") — the component's internal config lookup resolves to `undefined` rather than the hovered bucket's fit value, so a naive `labelFormatter={(bucket) => ...}` would print the tooltip's label as blank | minor (would have shipped a tooltip reading "count 80" with no indication of which fit range) | Traced `ChartTooltipContent`'s own source before wiring the formatter, since the same call had already gone quietly wrong once (see #126) | fixed — the formatter ignores its first argument and reads the bucket directly off `payload[0].payload.bucket`, the original datum Recharts still attaches even when the config-keyed label resolution fails |

---

## Phase 12b — brushable

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 129 | **Recharts renders no shape at all for a `count: 0` bucket — not a zero-height one, an absent one.** The real harvest's minimum fit is 25, so buckets 0/5/10/15/20 are always empty; without a fix, those five slots at the START of the chart have no DOM element to receive a click or a mousemove, even though the x-axis visually implies the full 0–100 range is live | medium (five of twenty buckets — a quarter of the chart's low end — silently unresponsive to the exact interaction this sub-phase adds; the slider remains a working fallback, which is why this isn't severe, but a user dragging into that region would see nothing happen with no indication why) | Counted DOM elements after wiring the drag handlers: 15 `.recharts-bar-rectangle` elements where 20 were expected, live in a real browser — not caught by any unit test, since jsdom's `ResponsiveContainer` fallback dimension happened to be tested with synthetic `fits` data that has no empty buckets | fixed — `minPointSize={2}` on the `Bar`, which floors every bar's rendered height so an empty bucket still gets a thin, real, clickable sliver. Re-verified live: 20 of 20 buckets now render, and a click/drag anywhere across the full width updates `fit` |
| 130 | Two `fireEvent`s (mousedown then mousemove) issued inside ONE `act()` block only applied the FIRST value — a naive drag test would have shipped believing three rapid mousemoves all landed, when only the batch's first synchronous state read did | medium (a test-only defect, but the kind that reports false confidence: `expected '?fit=25' to be '?fit=95'` failed loudly here, but a version of this test asserting only "some update happened" would have passed while proving nothing about the drag actually working) | Ran the drag test, watched it fail with the wrong value, then confirmed with a throwaway probe that separating each `fireEvent` into its own `act()` call fixed it — not assumed from a changelog | fixed — each step of a multi-event gesture gets its own `act()` call in `fit-histogram.test.tsx`, documented at the test with why, so a future test in this file doesn't reintroduce the same false pass |

---

## Phase 13b — accessibility, dark mode, and looking at it

The spec's own checklist is broad (keyboard traversal, focus rings, axe, chart tables, reduced
motion, forced-colors). Run literally rather than skimmed, it found the most defects of any single
phase since the original build — most of them invisible to every gate this project already runs,
because none of `typecheck`/`lint`/`test`/`audit`/`build` render a page, drive a keyboard, or ask
a browser what a screen reader would say.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 131 | **All twelve filter selects and the fit slider had a visible label with nothing wired to the control it sat above** — a bare `<span>`, not a `<label for>` or `aria-label`. A screen reader announced "combo box" with no name at all for any of them, and the fit slider's own `<input type="range">` had none either | severe (every filter control on the board's main route was unusable by name for a screen-reader user — not degraded, unusable: axe flagged it `critical`) | `pnpm dlx @axe-core/playwright` run against all seven nav routes, added specifically for this phase (`@axe-core/playwright`, dev dependency) | fixed — every `FilterSelect` call and the bespoke `comp` select now use `<Label htmlFor>` with a `useId()`-generated id, matching the pattern `job-search`'s own label already used; the fit slider gets `aria-label` threaded through to the actual `<input>` its `Thumb` renders (`Slider.Root`'s own `aria-label` does not reach it — a hand-edit to `slider.tsx`, same precedent as `badge.tsx`'s two lines). The sort bar's "+ then by…" select had the identical gap for a different reason (no separate label exists for it to point at) and got `aria-label` directly. 21 tests lock all of it, `getByLabelText`, not just `getByText` |
| 132 | `<dl>`/`<dd>` used for three unrelated facts (location, lead investor, headcount) on `/funded`, with no `<dt>` at all — invalid HTML, not a nitpick: a screen reader announces "definition list" for something that was never term/value pairs | medium (axe: `serious`) | Same axe sweep | fixed — a plain `<ul>`/`<li>`, the correct semantic for "an unordered list of facts"; Tailwind's preflight already strips list markers, so the visual result is identical, confirmed by screenshot |
| 133 | Two identical, small-but-real contrast shortfalls on `/system`: `--muted-foreground` on `--muted`/white is 4.34:1, the `destructive` tinted-badge recipe is 4.00:1 — both just under the 4.5:1 AA-body line, both PRESET tokens/recipes this project does not override. On top of the second, `status-badge.tsx`'s own `VOID` (`opacity-70`, applied to "rejected"/"dropped" for "no longer actionable") compounded them down to 3.15:1 and 2.71:1 | medium (axe: `serious`; the compounding on top was project-introduced, the base shortfall is not) | Same axe sweep, then reverse-engineered which base colour `opacity-70` was compositing against | **partially fixed** — `VOID`'s opacity is gone (never one of the five documented channels on `/system`'s own "signal budget" table; pure scope creep that measurably hurt an already-marginal pairing). The residual ~4.0-4.3:1 gap on `--muted-foreground` and the `destructive` tint recipe is a shadcn PRESET characteristic, used identically everywhere in the app — fixing it would mean deviating from "trust the preset," the boundary this project has held everywhere else (audit check 21). Documented rather than silently accepted: `/system`'s color-contrast axe finding is real and remains open by deliberate choice, not oversight |
| 134 | Inline `<code>` snippets on `/method` and `/system` inherited ambient `text-muted-foreground` from their parent paragraph, landing at 4.34:1 — the same marginal preset ratio as #133, but reachable WITHOUT the preset boundary this time, since the code element's own text colour was never specified | minor (axe: `serious`, but a one-class fix) | Same axe sweep | fixed — `text-foreground` added explicitly to all three occurrences (`/method` ×2, `/system` ×1), restoring full contrast; a code snippet standing out from muted surrounding prose is also the more legible choice on its own terms |
| 135 | Recharts renders `role="application"` (`accessibilityLayer`) on every chart for arrow-key data-point navigation, and shadcn's stock `ChartContainer` unconditionally hides its outline (`[&_.recharts-surface]:outline-hidden`) with no replacement — tabbing to either chart on `/jobs`, `/method` or `/system` showed nothing focused at all | medium (a real, silent gap in the stock component the whole app is built on; would recur in every future chart) | Manual keyboard-only traversal of all seven routes, 30 tabs each, checking `outline`/`box-shadow` on `document.activeElement` at every stop | fixed — a hand-edit to `chart.tsx` (third stock-file exception, alongside `badge.tsx` and `slider.tsx`): `focus-visible`-only ring, so a mouse click into the chart still shows nothing, matching this app's own convention everywhere else |
| 136 | `/method` and `/system` each render the identical `PlatformBars` chart through their OWN separately-written `<Figure>` call. Adding the phase's own "table view behind a disclosure" requirement to `/system`'s copy did nothing for `/method`'s — my own miss, caught only by looking at `/method` after believing the feature was done | minor (would have shipped one of two identical charts without the accessibility fallback the phase exists to add) | Screenshot review of `/method` after the `/system` fix — "View as a table" was missing | fixed — `PlatformBarsTable` extracted as a shared export from `platform-bars.tsx`, so both call sites pass the same markup instead of each hand-rolling (or forgetting) their own |
| 137 | No chart on the board had a text alternative at all — Recharts' `accessibilityLayer` narrates one value at a time as you arrow through it, which is not the same as a screen reader being able to read the whole distribution as a table | severe, until fixed (a genuinely missing accessibility feature, not a degraded one — the spec's own "every chart has a table view behind a disclosure" line named this exactly) | Named directly in the phase spec's own checklist, not discovered independently | fixed — `Figure` (the shared frame every chart and diagram renders through) gained an optional `tableView` prop: a native `<details>`/`<summary>` disclosure, collapsed by default, holding a real `<table>` with the same numbers the chart shows. Both `FitHistogram` and `PlatformBars` (both call sites) now have one; 5 tests on `Figure` itself lock the collapsed-by-default and after-not-before-the-chart ordering |
| 138 | `--success-foreground` was declared, exposed as a Tailwind utility, and displayed on `/system`, but consumed NOWHERE in the actual UI — `badge.tsx`'s `success` variant tints the background and colours the text with `text-success`, the same tinted recipe `destructive` uses, which has no foreground token at all. The token's own doc comment claimed it "mirrors the `--destructive` recipe exactly," which was never true once `-foreground` existed only on one side | minor (dead token, not a rendering bug, but a false claim in a comment on the one file this project treats as load-bearing) | Investigating why `/system`'s own colour-contrast table checked only the light-mode hex for `--success`/`--destructive`, which surfaced that `--success` and `.dark`'s copy use genuinely different formulas (unlike the chart tokens) — checking why led to checking what actually consumes `-foreground`, which was nothing | fixed — `--success-foreground` deleted from `:root`, `.dark` and `@theme inline`; `/system`'s `SEMANTIC` swatch array pairs `success` with `background` now, the same pattern `destructive` already used for the identical reason |
| 139 | `/system`'s own colour-contrast table checked ONLY the light-mode hex for `--success`/`--destructive`, leaving the dark-mode value (a genuinely different formula, not the same hex reused) completely unmeasured on the one page whose stated job is proving this | medium (the page's central claim — "the only colour claim left to defend" — was half-verified) | Reading the actual token declarations in `globals.css` before trusting the existing table, per the standing rule to verify against source rather than a page's own prior claims | fixed — `COLOUR_CLAIMS` now has one row per token per mode (4 rows, not 2), each hex sampled from a real rendered pixel via `getComputedStyle`/canvas in that mode, not converted from oklch by hand |
| 140 | `EmptyContent`'s five `Button`-rendered-as-`Link` call sites (`coming-soon.tsx`, `import-view.tsx`, `pipeline-view.tsx`) log a Base UI dev warning about `nativeButton` — **investigated, deliberately NOT changed**: the suggested fix (`nativeButton={false}`) makes Base UI add an explicit `role="button"` to the rendered anchor, overriding its correct IMPLICIT `role="link"` for what is a genuine navigational `href`. Confirmed by trying it: an existing, correct test (`getByRole("link", { name: "Open the board" })`) failed immediately, because the element's accessible role had actually changed, not just quieted a warning | minor (a harmless, dev-only console message; the suggested fix would have been a real accessibility regression for a real link) | Fixed as if routine, then caught by a REGRESSION in an existing test — a wrong hypothesis caught by rerunning the suite before it became a change, not before it was made, which is the tier below the wrong-hypothesis catches this project usually manages | reverted, documented — this is the one axe/console finding this phase leaves open on purpose, with a written reason, matching how #133 is handled |
| 141 | `src/components/coming-soon.tsx` — the phase-0d placeholder for `/jobs` and `/pipeline` before phases 3-9 built them for real — is dead code: imported nowhere, not even in a test | minor (clutter, not a defect; found only while investigating #140, which happened to touch this file) | `grep` for every import site turned up none | fixed — deleted |

## Phase 14a — harvest, route, Start and Playbook

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 143 | `src/app/page.tsx` (root `/`) redirected to `/system` with a comment reading "Becomes `/jobs` once the table lands in phase 3" — phase 3 has been `✅` in `BUDGET.md` since long before this phase, so the redirect was stale for the entire time the job board has been usable, and root never once landed on the actual home surface | minor (a working app, but the front door pointed at the wrong room; no test asserted the redirect target, so nothing caught it) | Noticed while reading `src/app/page.tsx` for precedent on how `/social`'s own index route should redirect | fixed — redirects to `/jobs`, stale comment removed |

Two spec deviations, decided by checking established precedent rather than following the phase-14a spec text literally, neither a bug:

- **The spec's own wording said to put `viewPlay`'s prose in `database/content/social/play.ts`, "rather than inline in the component."** `/method`'s and `/system`'s own static prose already lives as plain JSX directly in their page files, with no `content/` indirection — checked before writing a `content/` folder into existence, since one didn't exist yet anywhere in the codebase. The master plan's `content/` folder is for material a mechanical process could mistake for disposable (`dashboard.html`'s `CONTENT` blob, phase 15's problem, because nothing regenerates it and it sits next to a `harvest/` folder that IS disposable) — that reasoning doesn't apply to `/social`'s much smaller static prose, which has the exact same "hand-authored, no generator" status `/method`'s already does and lives the same way. `viewStart` and `viewPlay` are both plain JSX in their page files; no `database/content/` folder was created this phase.
- **`/social`'s top-level nav placement.** Not specified by the phase spec. Added to the existing "Work" group in `nav.ts`, alongside `/jobs` and `/pipeline`, rather than a new group — all three are ongoing, stateful trackers the person returns to, as opposed to "Research" (read-only company data) or "Reference" (static docs).

## Phase 14b — idea bank

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 144 | The `li`/`x` tab's empty-draft message was hardcoded to "No X version. This one needs the length." regardless of WHICH tab was actually empty. Safe in the prototype only because every harvest idea's `li` is guaranteed non-empty (measured: 0 of 22) and a manually-added idea's `li` AND `x` were both ALWAYS empty (`social.html:1034–1038` hardcodes both to `''`), so the LI tab could never actually reach this branch there. This phase's own add-idea dialog makes `li` a real optional field a user can leave blank — which the prototype's hardcoded wording renders wrong for the first time | medium (would have told a user their own LinkedIn draft was missing an "X version" — confusing, self-inflicted, and specific to a feature this phase itself added) | Traced through the empty-draft branch while writing `idea-sheet.test.tsx`'s edge-case tests, rather than trusting the prototype's copy verbatim | fixed — the message now names whichever tab (`LinkedIn`/`X`) is actually empty. `idea-sheet.test.tsx` has a dedicated test for a blank-`li` user idea, separate from the blank-`x` harvest case, so the two cannot silently collapse back into one |

Two audit findings from an early draft, fixed before commit rather than left for the sweep:

- Badge tags (`yours`/`de-id`/`repeat`/`LI only`) first shipped with `text-[0.6rem]` — an undocumented arbitrary value one hundredth of a rem off the audit's own documented exception (`text-[0.625rem]`, "mirrors base-mira's own badge size"). `pnpm run audit`'s check 27 caught it immediately; the override was redundant anyway, since `Badge`'s own base class already sets `text-[0.625rem]`. Removed entirely rather than corrected to match, since there was nothing to override.
- A test written against a mock that unconditionally resolves to `DEFAULT_STATE` (the same simple mock `role-sheet.test.tsx` uses) failed on its second assertion: clicking "mark as posted" twice in one test needs the SECOND click to read the state the FIRST click actually produced, and a static mock silently discards it on every resolve. `mark-posted-button.test.tsx`'s mock now runs patches through the real (pure) `applyPatch` reducer against a module-level `serverState`, reset per test — a mock that behaves like the real server action for exactly the one case (write, then read the result, then write again) the simpler static mock cannot support.

## Phase 14c — book track

No product bugs — `chapter.set` and `ChaptersSchema` were already correct and needed no changes.
Two of my own test-authoring mistakes, caught by running the suite before committing, not after:

- `book-card.test.tsx`'s "posted count increases" test used the same static-`DEFAULT_STATE` mock
  `role-sheet.test.tsx` uses, and failed for the identical reason phase 14b's #144-adjacent finding
  did: the optimistic "1 of 3 posted" is real for one paint, then the mock's resolved value
  (always `DEFAULT_STATE`) overwrites it back to "0 of 3" the instant the fake write settles, so a
  `waitFor` polling after that point never observes the increment. Fixed with the same
  real-reducer mock pattern `mark-posted-button.test.tsx` and `chapter-grid.test.tsx` already use.
  Three of four social component test files now share this pattern; a fourth naive one
  (`idea-sheet.test.tsx`) only survives because none of its assertions read state after a write
  resolves — worth remembering before adding one that does.
- `chapter-grid.test.tsx`'s "toggling one chapter leaves every other book untouched" test rendered
  two `ChapterGrid`s side by side (five chapters and three chapters) and used a bare
  `getByRole("button", { name: "Chapter 2, not posted" })` — both grids have a chapter numbered 2,
  so the query was ambiguous by construction from the moment a second grid existed in the same
  test. Fixed by scoping each assertion to its own grid via `within()`, keyed off a `data-testid`
  wrapper, rather than relying on the number alone to disambiguate.

## Phase 14d — twelve weeks

No product bugs in existing code — `week.set`'s merge semantics (preserve whichever field a patch
omits, delete the whole entry when both end up unset) were already exactly what the spec's own
risk section described, and needed no changes to support this phase.

One self-caught mistake in code THIS phase wrote, before it ever reached a commit:

- `import_social.py`'s own new dangling-idea-reference check (added this phase, so `w.big`/`w.light`
  get verified against real idea ids at import time) failed on the real, valid harvest the first
  time it ran: `{a} | {b} - c` in Python parses as `{a} | ({b} - c)`, not `({a} | {b}) - c` — set
  union binds LOOSER than set difference, the opposite of what the expression's own shape suggests
  to someone reading it left to right. Caught immediately by running the script rather than trusting
  it, since a check that reports a false failure on good data is exactly as untrustworthy as one
  that reports a false pass on bad data (see the report's own "negative-test anything new" habit,
  #2 in the list below). Fixed with an explicit intermediate variable
  (`referenced = big | light; dangling = referenced - ids`) rather than a denser one-liner relying on
  operator precedence to read correctly.

`2026` (the master plan's own literal, in `book_facts`'s "years old" stat) was verified against
`meta.as_of` rather than reproduced as a hardcoded number or `new Date().getFullYear()` — the
spec's own "verify before hardcoding" flag was correct to raise this. Anchoring to `meta.as_of`'s
year keeps the number consistent with a fixed, dated harvest rather than drifting against a live
clock the surrounding prose was never written against.

## Phase 15a — extraction and the route shell

The foundational sub-phase of the hard phase, and it behaved like one: **nine findings, six of
them the phase spec or the master plan being wrong about the source document.** That is the
outcome the "phase specs are drafts, not ground truth" rule exists to produce — every one was
found by measuring the file rather than by building on what the plan asserted, and every one would
have been silent (a wrong number rendered confidently) rather than a crash.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 145 | The spec's central technical claim was wrong: "`dashboard.html` is not valid JSON — `DATA` and `CONTENT` are JS object literals with unquoted keys and single-quoted strings", with instructions to `eval` them through node because `json.loads` could not read them. **Both blobs are valid JSON** (`dashboard.html:546`, `:2484` — quoted keys, double-quoted strings). The claim was a misdiagnosis recorded during planning, where a span that accidentally included `var CONTENT =` or a trailing `;` failed to parse and the parser got blamed instead of the slice | medium (would have shipped an `eval`-based extraction whose looser parsing is strictly worse here: a subtly wrong brace-matched span still evaluates to *something*, where a JSON parser rejects it) | Tried `json.loads` on the extracted spans before writing the node path the spec prescribed | fixed — `json.loads` for both blobs, chosen *because* it is stricter. node is still used for the two things that genuinely are JS: `figMoved`'s unquoted-key row literal, and running `scatterLayout()`. Spec corrected |
| 146 | `months[].m` is **`"Sep 2026"`** — the abbreviated month — not `"September 2026"` as phase-15.md, 15a and 15c all stated. The master plan had it right (it uses `"Sep 2026"` as its own example of the format that must not become a key); my planning docs introduced the error | low, but it decided an implementation: a `%B`-based parse, or a JS `new Date("September 2026")`, would have failed on every row | Printing `months.map(m => m.m)` before writing the normaliser | fixed — normalised with `%b`, all six keys asserted against `ChecksSchema`'s own regex. Three specs corrected |
| 147 | **The elicitation blob's structure is nothing like the uniform Q&A schema the plan assumed**, and the assumed record shape (`{batch, question, capability, demandPct, selfScore, asked, answered, verdict, score}`) is unfillable. Measured: 3 `<h3>` sections of which only ONE is a numbered batch (no Batch 2 or 3 exists, so `batch` would be invented); 13 `<h4>` blocks of which 3 are not questions at all; `capability`+`demandPct`+`selfScore` together on **2 of 13**; a `<blockquote>` verbatim answer on **4 of 13** with four different lead-ins; a score line on 8 of 13 in four phrasings, two of which put the score in the heading instead; and `<ol>`/`<ul>`/`<table>` inside some blocks, one of which is only a table | severe, had it shipped (a card design assuming every block has a capability and a score badge renders eleven near-empty cards, and the honest alternative — inventing values to fill the columns — would have put fabricated data in the one view whose entire subject is what was and was not evidenced) | Exactly the check the spec itself demanded: "before assuming the shape found in the first batch holds for all of them, check at least two more batches". It did not hold | fixed — the record is `{preamble, sections[{heading, lead, blocks[]}]}`, every optional field `null` where the source is silent. Specs 15, 15a and 15d all corrected with the measured table |
| 148 | `DATA.scatter` carries **no** jitter coordinates — `cap`/`leg` are raw integers and `scatterLayout()` derives positions at render time from `hash32` (`dashboard.html:2793`). The top-level plan requires jitter "precomputed in the data step… never re-derived in a render callback", and 15c's spec tells the builder to *confirm the data carries it* — an instruction that could only ever fail, since nothing upstream produced it | medium (15c would have had to either reimplement `hash32`/`unitOf`/`scatterLayout` in TypeScript — a fresh chance to get a hash subtly wrong, in the one place a wrong answer moves a capability into the wrong quadrant — or plot raw integers, silently collapsing 7 collision groups into single points) | Read `scatterLayout()` while checking whether the plan's data-integrity rule was already satisfied | fixed — 15a precomputes `scatter[].x`/`y` by extracting the prototype's own three functions by name and running them through node, so the algorithm is the authoritative one rather than a port of it. `meta.thresh` (2.5) ships alongside. 15a and 15c corrected |
| 149 | The maximum jitter displacement is **~0.3852**, not the `0.36` that both the master plan and `scatterLayout()`'s **own comment** assert. `R` is capped at 0.36, then scaled by `(0.93 + 0.14 * unit)`, which reaches 1.07 (`dashboard.html:2803,2807`); the largest displacement in the real data is 0.3683 | low — the conclusion both documents draw from the figure ("well under the 0.5 needed to cross a 2.5 threshold") remains true with margin. But an assertion written against `0.36`, as the plan's wording invites, fails on valid data | The extraction script asserts the property that matters (`< 0.5`, so a point cannot leave its own cell) rather than the number the docs quote; the observed 0.3683 then showed the quoted number was wrong | documented — guards assert `< 0.5` in the script, in `assertSkillAnalysisIntegrity`, and in the test suite. No code change needed; the prototype's comment is left alone, since `analysis/` is read-only |
| 150 | My own first version of the view table conflated two distinct facts the source keeps separate — what a view RENDERS versus what the nav's read-time COUNTS — and the nav rendered "Cuts 1 min" where the prototype shows "9". The source distinguishes `withProse(...)`/direct `proseBlock()` calls (rendering) from `mins:` declarations (read-time); `cuts` renders `killlist` but declares no read-time, so it shows a count | medium (a wrong number in the nav, in a port whose whole claim is fidelity) | Writing the "the table can't lie" test, which also caught that `artifacts` and `corrections` reach their views through direct `proseBlock()` calls rather than the VIEWS array and had been dropped from the table entirely | fixed — `prose` and `readTime` are now separate fields, `artifacts`→moves and `corrections`→method restored, and three tests pin the exact badge split: read-times on 8 views, counts on 3, nothing on 2 |
| 151 | **Audit check 26 claimed "every nav route returns 200" while checking 7 of 9.** Its `ROUTES` was a hardcoded literal that silently stopped covering the nav the moment 14a added `/social` — so a whole section could 404 with the check still green | medium (a check that narrows every time the app grows is the "reports ok when it should fail" case the report's own habit #2 names, and it had already been wrong for two sub-phases) | Noticed the check passing immediately after adding 13 routes it could not have tested | fixed — `ROUTES` is now derived from the three nav tables (`nav.ts` hrefs, `social-nav.tsx` hrefs, `skill-analysis-nav.ts` slugs), 27 routes, and the count is printed in the check's own label so a silent narrowing is visible. Negative-tested by adding a nav entry with no page: fails with `/skill-analysis/does-not-exist -> 404` |
| 152 | Nav rows glue the badge to the label in the **accessible name**: React strips whitespace between adjacent JSX elements, so a screen reader hears "Cuts9" and "Elicitation14 min". The pre-existing `Rail` has the identical defect ("Open roles841") and has had it since phase 0d, through phase 13b's axe sweep — axe does not flag it, since it is not a WCAG violation, just a name that reads wrong | low (announced text only; sighted users see the correct layout either way) | Writing `getByRole("link", { name: "Cuts 9" })` and watching it fail, then printing the real `textContent` rather than loosening the query to a regex | fixed in both components with an explicit `{" "}` — whitespace-only text nodes are not rendered as flex items, so there is no visual change. A test pins the exact `textContent`, because a regex-based assertion would pass on the broken version |
| 153 | 15a's own verify block recommended `grep -c '<h4>' analysis/dashboard.html` as the cross-check on the parsed record count. It returns **2** against 13 real blocks: `grep -c` counts LINES containing a match, not matches, and the blob sits on a handful of lines — and the file has 26 `<h4>`s in total anyway, several of them inside `categories` | low, but it is the fifth instance in this report of a verification method being the false negative (after two other `grep -c` cases and two substring counts) | Ran the command the spec recommended, saw `2`, and checked why rather than assuming the parser had failed | fixed — the verify block now asserts against the extracted field itself, and the same assertions live in `skill-analysis.test.ts` so they run every suite. Spec corrected with the reason |

One self-caught mistake in this phase's own new code, fixed before commit:

- The first version of the elicitation parser stored only the tag-stripped `heading`, which
  silently dropped the `<strong>` inside 2 of the 13 headings — 34 characters, with every count
  still correct. Caught by reassembling the parsed output and diffing it against the source, a
  check that then became permanent: the script now refuses to emit a lossy parse, and
  `skill-analysis.test.ts` re-checks the committed file (so a hand-edit that passes the script
  still fails the suite). Negative-tested by reverting the fix, which produces
  `elicitation parse is lossy: reassembly diverges at char 17724`.

Two facts worth carrying into 15b–15e, both verified here rather than assumed:

- `figSplit`'s hardcoded `can = 12, cannot = 6` is exactly `pareto` grouped by `axis`
  (`{legibility: 12, capability: 6}`, 18 squares), and `figTwoByTwo`'s hardcoded `'12 skills here'`
  is exactly the bottom-right quadrant count at `meta.thresh` (`tr 14 / br 12 / tl 3 / bl 6`,
  total 35). Both literals are currently CORRECT — they are frozen, not wrong, which is why
  nothing looks broken today and why rewiring them is the only thing that keeps them right.
- Quadrant counts were deliberately NOT precomputed into the harvest, unlike the jitter: they
  need no hash and no seeded randomness, so a 3-line pure `quadCounts(scatter, thresh)` is
  trivially testable, whereas a stored count would be a stale denormalisation of `scatter`.

---

## Phase 15b — Work views: Now, Queue, Moves

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 154 | The spec said Queue "Hosts `figTrack`" (`dashboard.html:2908–2933`). `figTrack()` is called exactly once in the source, inside `viewMoves` (`dashboard.html:4329`) — never inside `viewQueue`. Building it into the Queue page as instructed would have shipped the chart on the wrong view entirely | medium (not a crash, but a whole component in the wrong place — the kind of drift a screenshot-only check would also miss, since a chart rendering *somewhere* looks fine) | `grep -n 'figTrack(' analysis/dashboard.html` before starting, per the standing rule to verify a spec's shape against the source | fixed — `MoveTrack` built into `src/app/skill-analysis/moves/page.tsx`, not `queue/page.tsx`. Spec corrected |
| 155 | The spec said Moves "is the ONE view in this sub-phase that touches interactive state" via a `move.set` checkbox. `grep`ing `isDone(`/`setDone(` shows both used only in `viewNow`'s `queueRowCompact` (`dashboard.html:3162–3166`) and `viewQueue` (`3241–3245`, `3283`) — `viewMoves` has zero occurrences of either | medium (would have shipped a checkbox on the one view that has none, and — worse — left Now and Queue, which actually own the state, without the control the spec assigned elsewhere) | Same grep pass, run before implementing rather than after a test failed | fixed — `MoveCheckbox` used in `QueueCompact` (Now) and `QueueView` (Queue); `moves/page.tsx` renders six `<details>` with no checkbox anywhere |
| 156 | `viewQueue` is a fully interactive sortable 8-column table (click-to-sort on four columns, a stable plan-order tiebreak, a live `Hours remaining/done/Moves cleared` summary with a progress bar) — far more than the spec's description of a page that "hosts" a chart. The spec's own hardcoded `18`-hour marker for `figTrack` also turned out to be exactly `queue[1].cum_hi` in the current data, i.e. derivable, not a fact to repeat as a second literal | low (scope was undersized in the spec, not wrong; caught before building rather than after, so it cost no rework) | Reading `viewQueue` in full end-to-end before writing `QueueView`, per the spec's own "read in full" instruction | fixed — built the full table as specified once read correctly; `MoveTrack`'s marker computed as `queue[1].cum_hi` rather than a second hardcoded `18` |
| 157 | The Queue table's rightmost columns (`Unlocks`, `Deadline`) were silently clipped with no visible scrollbar — found only by looking at a rendered screenshot, not by `tsc`, lint, or any test. Two compounding causes: (1) a redundant `overflow-hidden` wrapper stacked around `Table`'s own already-`overflow-x-auto` internal container (`ui/table.tsx`'s `data-slot="table-container"`), plus a page-level `max-w-3xl` (768px) constraint on content whose natural table width measured ~1065px; (2) after removing both, the table STILL overflowed (1066px scrollWidth vs 960px client width at 1440px) because the stock `TableCell` bakes in `whitespace-nowrap` (`ui/table.tsx`), so percentage width hints on the `Move`/`Unlocks` headers were inert — nowrap text establishes its own min-content width regardless of any column-width hint | severe if shipped unnoticed (real content — a move's deadline — invisible with no affordance that anything was cut off, on the page whose entire job is "tick what you finish; the hours below update") | Screenshot, not assertion — this project's own repeated lesson. First round only found cause (1) via Playwright `scrollWidth`/`clientWidth` measurement; the width hints from that fix still didn't close the gap, which is what surfaced cause (2) | fixed — `overflow-hidden` removed from both wrapper divs (`queue-view.tsx`, `queue-compact.tsx`); the `max-w-3xl` div removed entirely from `queue/page.tsx`; `Move`/`Unlocks` columns given `w-[32%]`/`w-[20%]` matching the prototype's own `.qtbl` rule (`dashboard.html:253–254`) plus an explicit `whitespace-normal` override; `#`/`Cumulative` given `hidden lg:table-cell` matching the prototype's own `hide-sm` on the same two columns (`dashboard.html:3247,3257`). Verified via Playwright `scrollWidth === clientWidth` at both 1440px and 1024px, then confirmed visually in all four screenshots (both widths × both modes) |
| 158 | `MoveTrack`'s chart rendered as **entirely blank whitespace** on `/skill-analysis/moves` — every SVG element present in the DOM, correctly computed, correct fill colours, but the whole `<svg>` measured 0×0. Root cause: recharts 3.x's `ResponsiveContainer` no longer clones `width`/`height` onto its child (verified by reading `node_modules/recharts/es6/component/ResponsiveContainer.js` directly) — it exposes them only through a React context that real Recharts primitives (`<BarChart>`, etc.) read internally, and deliberately renders its child inside a `{width:0, height:0, overflow:'visible'}` div (recharts' own documented "shrink" trick, intended to work only because a real chart's internal `<Surface>` receives literal pixel dimensions from that context and overflows visibly). A hand-rolled `<svg>` never reads that context. Giving the svg `width="100%" height="100%"` did not fix it either, on the same first attempt — 100% of a 0×0 ancestor is still 0 | severe if shipped unnoticed (an entire chart silently invisible, with zero error, zero warning, and a passing `tsc`/lint/test suite — exactly the failure mode phase 0's own "look at it" lesson and check 25's `isAnimationActive` history exist to catch, but neither applied here since nothing was animating and no mark was `<Bar>`/`<Line>`/etc.) | Screenshot — the region between "Bar width is hours…" and "View as a table" was blank space. Diagnosed by walking the DOM parent chain with Playwright (`boundingBox()` at each ancestor) until the exact 0×0 node was found, then reading recharts' own source to understand why | fixed — stopped using `ChartContainer` (which always wraps children in `ResponsiveContainer`) for this component and switched to using the exported `ChartStyle` sub-component directly, with a manually-set `data-chart={chartId}` attribute (the actual thing `ChartStyle`'s injected CSS selects on) and the `<svg>` sized with plain Tailwind classes (`h-full w-full` inside a `h-28 w-full` wrapper) — normal CSS box sizing, no recharts sizing machinery involved. Verified the `<svg>` now measures its full container box (672×112 at 1440px) and the CSS-variable colour still resolves, then confirmed visually in both light and dark screenshots |

Three React Compiler lint errors and one self-caught Rules-of-Hooks violation, all fixed before
commit rather than suppressed:

- `Date.now()` called directly inside a Server Component's render body trips
  `react-hooks/purity` (a real ESLint error in this config, not a warning). Fixed with a plain
  `now()` wrapper in `skill-analysis-dates.ts` — a non-component-shaped function is not subject
  to the same check.
- `move-track.tsx` originally accumulated segment x-positions with a mutable `let acc` inside
  `.map()`, tripping `react-hooks/immutability`. Fixed by deriving each segment's start directly
  from `m.cum_hi - m.hi`, data the harvest already carries per row, so no accumulator is needed.
- `queue-view.tsx`'s `SortHead` was originally defined as a nested `function SortHead(...)` inside
  `QueueView`'s render body, tripping `react-hooks/static-components` (a nested component
  definition is recreated every render). Fixed by hoisting it to module scope with `sort`/
  `onToggle` passed as explicit props.
- An early draft of the Queue live-totals loop called `useMoveDone(r.id)` inside a `for` loop with
  an `eslint-disable-next-line react-hooks/rules-of-hooks` comment — a genuine Rules-of-Hooks
  violation dressed up with a disable comment rather than fixed. Recognised as such before commit
  and replaced with a new `useMovesMap()` hook (mirroring the existing `usePostedMap()` pattern)
  that returns the whole map once, so the loop does plain object lookups instead of calling a hook
  per iteration.

One design-system boundary deliberately upheld rather than reached past: `CheckpointBlock`
renders `border-destructive/40 bg-destructive/5` on a failing month check but applies **no**
color on a passing one, because `--success` is reserved by explicit prior decision (phase 0's
design-system section) to "one consumer forever: `offer`" — extending it to a checkpoint pass
indicator would have been a second, undocumented consumer.

**Flagged, not fixed here:** `src/app/companies/page.tsx:29` wraps its `Table` in the identical
`overflow-hidden rounded-md border` pattern that caused bug #157 — a smaller table (304 rows,
fewer/narrower columns) that has not yet been observed clipping anything, but carries the same
latent risk. Out of scope for 15b; worth a look next time that page's columns change.

---

## Phase 15c — Read-once views: Findings, Diagnosis, Channels, Calendar

The sub-phase the spec warned was trap-heavy, and the warning was right about the *kind* of
trap while being wrong about where it was. **Six frozen literals, not the two the spec names**,
and a whole view missing from its Build section.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 159 | The spec's Build section **omits the Findings view entirely**, despite naming it in the phase title, the phase goal, and the nav group. `viewFindings` (`dashboard.html:4348–4361`) is a real view with a claim, two figures and a prose block, and `/skill-analysis/findings` was still a `ViewStub` — so following the spec literally would have closed the phase with one of its four views unbuilt | medium (an unbuilt route that audit check 26 cannot catch, because the stub returns 200) | Cross-checking the phase title against its own Build headings before starting | fixed — built, and the spec's Build section corrected |
| 160 | The spec assigns `figTwoByTwo` to the Diagnosis view and discusses `figSplit` there too. **Both are called from `viewFindings`** (`:4357–4358`); `viewGaps` calls neither. `viewGaps` hosts exactly two graphics — the scatter and the Pareto | medium (two figures on the wrong page; nothing would have errored, and Diagnosis already has two charts so the page would have looked plausible) | `grep -n 'figSplit()\|figTwoByTwo()'` before building, which returns one call site each. **Third instance of this exact error class** — cf. #154 (figTrack assigned to Queue, actually in Moves) | fixed — both built into Findings. Spec corrected |
| 161 | The spec describes the scatter's axes as "0–4 both". The real domain is **−0.72 to 4.72** (`:3335`); 0–4 is only the visible ticks. The margin is what the four corner quadrant labels are drawn into, and the precomputed jitter already pushes one point to x = 4.191 | medium (a [0,4] domain clips a real data point and leaves the four quadrant counts — the top-level plan's own "render the counts as numerals" requirement — with nowhere to go) | Reading `drawScatter` in full, which the spec itself flagged as only partly read during planning | fixed — domain ported exactly, ticks pinned to 0–4. Spec corrected |
| 162 | `viewGaps`' own chart caption hardcodes **"80% of gap mass takes 10 of 18 gaps. There is no knee."** (`:3708`) — while the paragraph *directly below it* computes both numbers from `meta.pareto_boundary_index + 1` and `pareto.length` at render time (`:3713–3715`). Two adjacent sentences, one frozen and one live, saying the same thing | low (currently correct: bi+1 is 10 and pareto.length is 18 — measured. It is the next re-score that makes it a lie, and the claim line is the one a reader believes) | Noticed while porting the caption that the note under it recomputed the same figures | fixed — both derived; a test pins that the claim moves when the boundary index does |
| 163 | `figTimeline` carries **three** frozen literals for one date: the decision line's x at `segW * 3.5` (`:2984`), its label `'15 Dec — decide whether to change tack'` (`:2988`), and an aria-label reading `'September 2026 to February 2027'` (`:2973`). All three are derivable from `months[3].items`' own `"15 Dec reweight decision"` — which `drawChannels` already parses with a regex for its own marker, so the SAME date is derived in one figure and hardcoded three ways in another. Derived, the position is 3.45 columns against the hardcoded 3.5: half a day's width, which is why it never looked wrong | medium (three copies of one fact, in the view whose entire subject is a schedule) | Porting `drawChannels`' `markDate` first, then recognising its regex covered `figTimeline`'s hardcoded date too | fixed — `reweightMarker()` is the single source; `monthAbbrev`/`monthLongLabel` retire the hardcoded year strings alongside it |
| 164 | **The 15a jitter guard was blind to a MISSING coordinate.** `Math.abs(p.x - p.cap) >= 0.5` is `NaN >= 0.5` when `x` is absent, which is `false` — so a scatter point with no precomputed `x`/`y` passed the integrity check silently and simply vanished from the chart. Verified by deleting one point's coordinates: the check stayed quiet and the page still returned 200 | medium, and squarely the "a check that reports ok when it should fail" case the report's own habit #2 names — the guard existed precisely to protect the coordinates this phase's scatter reads | Asking what this phase depends on that no check would notice, then deleting a coordinate to find out | fixed — a `Number.isFinite` pass runs first and names the offending capability. Negative-tested against both an absent and a `null` coordinate, and against the real file |
| 165 | **Tailwind v4's scanner does not skip comments.** A code comment written to explain why an arbitrary-value background utility was being avoided *contained the utility*, wildcard included, so Tailwind generated `background-color: var(--color-*)` — invalid CSS that failed the entire stylesheet and 500'd the page. Then the fix appeared not to work: the compiled CSS kept the broken rule after every source reference was gone, because the running dev server's in-memory CSS cache was stale. Confirmed by grepping the whole tree for the candidate (absent) while the error persisted; a dev server restart cleared it | medium (a comment is not supposed to be able to break a build, and the stale cache turned a one-line fix into a wrong-hypothesis hunt) | The page 500'd with a CSS parse error naming a class nothing had written | fixed — comment rephrased to describe the utility instead of spelling it, with a note in place so it is not reintroduced. Worth remembering generally: never write a bracketed Tailwind class in prose inside a scanned file |
| 166 | The prototype's Pareto bars use **two different opacities for the same state**: `.5` when first drawn and `.42` on `mouseleave` (`:3584`, `:3599`), so any bar past the 80% boundary permanently changes shade once hovered | minor, and not our bug — it is in the read-only prototype | Porting the hover states and noticing the two numbers disagree | pinned — the port uses one value (`.5`) consistently; `analysis/` is read-only and stays as it is |
| 167 | The top-level plan states `share` is "**exactly** `mass / total_gap_mass × 100`, so this costs no information", which is what licenses plotting `share` instead of `mass` to avoid a dual axis. It is not exact — every `share` is rounded to one decimal, so the 18 of them sum to **100.3**, not 100 (the `cum` column does end at exactly 100). The substitution is still sound: the max per-row error is 0.048 points, inside the source's own 0.12-point tolerance | low (the conclusion holds; the wording invites a test asserting `sum === 100`, which would fail on correct data — the same trap #149's "0.36" jitter figure set) | Measuring the substitution before relying on it | documented — two tests pin both the 0.12-point agreement and the 100.3 sum, so the discrepancy is recorded rather than rediscovered. The plan's wording is annotated in the phase file |
| 168 | The hand-authored prose fragments have **lost their section headings**: `CONTENT.typeC` begins mid-sentence with `<p>, and unmovable by either axis</p>`, and `typeA`/`typeB` open directly with `<table>` and no title at all. So the Diagnosis view renders three unlabelled tables in a row, one preceded by an orphan comma. Verified against the prototype's own extracted `CONTENT`, so 15a's extraction is faithful and the defect predates this port | low (visible but cosmetic, and the prototype renders identically) | Reading the rendered page rather than only the components | open, **not fixed on purpose** — the converter that produced these fragments no longer exists, so a heading cannot be recovered; inventing one would be authoring analysis prose rather than porting it. Owner `phase-15e`, which is the phase that revisits content completeness |

Five self-inflicted mistakes in this phase's own new code, all fixed before commit:

- The scatter's quadrant labels were first written as a function returning an anonymous
  component, which `react/display-name` rejects. Restructured into a named `QuadLabel` passed as
  an ELEMENT to `ReferenceArea`'s `label` — Recharts clones it with the area's own pixel viewBox,
  so the placement still comes from the library rather than from guessed offsets.
- A test used the regex `s` (dotAll) flag, which this tsconfig's target predates. `pnpm test`
  passed it happily — vitest strips types rather than checking them — and only `tsc` caught it,
  which is the exact reason the gate list has both.
- Two legend swatches used an arbitrary-value background utility, which audit check 27 correctly
  flags; switched to inline `style` for a variable that is injected at runtime anyway.
- The waffle and 2×2 were left unconstrained and rendered at 1.6x their intended scale, making
  their 12.5px legends larger than the page's body text. Both now cap near the source's own
  `max-width` (1.15x the viewBox).
- The first light/dark pairing for the two binding axes (`--chart-4`/`--chart-2`) left only ΔL 21
  between the series, and they were not tellable apart. Found by looking at the screenshot, fixed
  by measuring all five tokens in both modes and picking the maximally separated pair.

One bug closed that a passed phase owned, found by sweeping every scroll container on all seven
Skill Analysis routes at both desktop widths:

- The Now view's compact queue table overflowed its container by 113px at 1024px (15b). Same
  shape as #157 but with an affordance — the container is `overflow-x-auto`, so it scrolled
  rather than clipped. Fixed with the `whitespace-normal` override `queue-view.tsx` already
  needed, and the channels route table got the same treatment on its wordiest headers. Every
  remaining overflow in that sweep is a deliberate `sr-only` caption, the skip link, or the
  Agentation dev toolbar.

---

## Phase 15d — Reference I: Score, Elicit

The spec's own corrected description of the elicitation record was accurate in every measured
detail — the first phase-15 sub-phase where the data shape held. What did not hold was where a
figure lives (again) and what the parsed metadata is *for*.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 169 | The spec assigns `figMoved` to the Scorecard view. `figMoved()` is called from `viewElicit` (`dashboard.html:4389`) and nowhere else; `viewScorecard` hosts only `figDumbbell` (`:4373`). **Fourth instance of this error class** in phase 15 alone — #154 put `figTrack` in Queue when it is in Moves, #160 put `figSplit`/`figTwoByTwo` in Diagnosis when they are in Findings | medium (a whole figure on the wrong page; both pages have prose and a chart, so neither would have looked broken) | `grep -n 'figMoved()'` before building, which is now the first thing done in every 15x sub-phase | fixed — built into Elicitation. Spec corrected |
| 170 | **`viewElicit`'s claim contradicts the chart directly beneath it.** The claim reads "Two scores went up because your answers were specific. Two stayed put because they were not." (`:4387`); `figMoved`'s caption reads "Three went up… One went down" (`:3027`); the data is 3 up, 1 down, **0 held**. So the claim is wrong on both counts and invents a category the data has none of | medium (the claim is the sentence a reader believes, and it is the first thing on the view) | Deriving the counts from `moved-scores.json` to check the caption, and noticing the claim above disagreed with both | fixed — both derived, so the contradiction is unrepresentable rather than merely corrected. Deriving them then made the two sentences near-identical, so the count now appears once (in the page claim, the source's own placement) and the figure's caption explains how to read the chart instead |
| 171 | `figDumbbell` draws the hollow marker (what anyone can verify) FIRST and then covers it with a filled marker (what you can do) of the **same 4.6 radius** (`:2956–2958`). Measured: 8 of the 16 plotted rows score equal on both axes, so half the chart silently shows one dot where there are two, and "both at 3" is indistinguishable from "only capability known" | low, but it is half the rows of a chart whose stated subject is "the gap between the two dots" | Counting `cap === leg` across the plotted subset before writing the markers | fixed — filled dot first, hollow ring second and one unit wider, so a coincident pair reads as a ring around a dot and a real gap still reads as two marks |
| 172 | `figDumbbell`'s caption hardcodes "**The 16** skills employers ask for most" while the subset is computed (`hard_pct >= 10`, then `slice(0, 16)`). 27 rows currently clear the filter so the literal is right; with fewer than 16 qualifying it would state a number the chart does not draw. `viewScorecard`'s lede hardcodes "**35** skills" for `scatter.length` the same way (`:4368`) | low (both correct today — the frozen-literal pattern this phase group keeps finding) | Checking how many rows actually clear the filter before trusting the caption | fixed — both derived |
| 173 | **The Elicitation nav read-time omitted every block heading.** The layout counted the preamble, section headings, section leads and block bodies, but not the 13 `headingHtml` strings the parse had hoisted — 113 words of 3104. The prototype counts the whole undivided blob, so anything the parse lifted out has to be counted back in | low: both totals round to **14 minutes**, so the badge was never wrong. It is logged because the badge was right by luck, and a different content mix makes it a minute off with nothing to notice | Asking what this phase touches that no check covers, then recomputing the prototype's `readMins` over the raw blob and comparing word counts | fixed — headings included; the total now reproduces the source's 3104 words exactly |
| 174 | `assertSkillAnalysisIntegrity` had **no checks at all** for `moved-scores.json` or `elicitation.json`, the two content files this phase's views are built from. An empty `moved-scores.json` renders `figMoved` as an empty figure, and a block with an empty `headingHtml` renders a blank heading above real prose — both silent, both 200 | medium, the same silent-blank class as #164 (the scatter's missing coordinates), in the files a whole view depends on | Same probe habit: the new views read two files nothing validated | fixed — non-empty, numeric and within the 0–4 rubric for moved scores; non-empty sections and a heading plus body for every elicitation block. All five conditions negative-tested by injecting each violation and restoring the files byte-identically |
| 175 | Self-inflicted, and the reason #175 is worth reading: the first version of the elicitation card surfaced every parsed field as visible chrome — a `questionId` badge, a capability/demand/self-score list, the `score` as a verdict line, a verbatim-answer footnote. **All of it duplicated text already on the page.** The 8 `score` strings are still inside `html`; the 10 `questionId`s are the first words of their own headings; capability, demand and self-score are parsed out of the heading that still states them; `hasVerbatimAnswer` marks a `<blockquote>` the body renders anyway | medium had it shipped — every one of 13 cards would have repeated itself, on the view whose subject is a verbatim record | A test query matching TWO elements where it expected one, which is the only reason it was caught; the rendered page looked plausible | fixed — each block renders a heading plus its body, and the parsed fields carry the anchors, the index and a one-line record summary instead. The spec's "treat the metadata as enrichment" is what invited this, and the phase file now says why that reading is wrong for this data |

---

## Phase 15e — Reference II: Corpus, Market, Cuts, Method

The sub-phase framed as low-risk ("every chart already reads real data") turned out to own the
session's one carried-forward bug, plus a defect in the AUDIT ITSELF rather than in the port.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 176 | **Closes #168** (carried forward from 15c, owned by this phase per the Open table). `type-a.html`/`type-b.html` render as bare tables with no heading, `type-c.html` opens mid-sentence with an orphaned ", and unmovable by either axis" — a defect in the SOURCE document, confirmed by diffing against `analysis/dashboard.html`'s own `CONTENT` blob byte-for-byte | low, but it was the one item standing between the plan and a clean Open table | Originally found in 15c by looking at the rendered Diagnosis page; resolved here by reading the document's own CSS comment (`dashboard.html:36–37`), which names the exact classification and gap counts (12/6) the missing headings needed | fixed — `gaps/page.tsx` (a 15c file) now titles the three tables "Type A — capability-bound" / "Type B — legibility-bound" / "Type C — outside either axis", sourced from the document's own vocabulary rather than invented, with a test pinning the row counts against the live axis split |
| 177 | `viewMethod`'s "What the pipeline had to solve" disclosure (57-screenshot OCR notes: the Ashby sidebar repetition, the two-column interleaving, "AI" misread as "Al" in 48 of 57 files) is hand-typed HTML embedded directly in the view function's own body (`dashboard.html:4409–4427`) — not part of `CONTENT` or `DATA`, so 15a's extraction pass never touched it, since that pass only pulled fields those two blobs actually contain | medium (the same "content trapped in a component" shape as #169's `figMoved`, just a phase later and in prose rather than a chart) | Building the Method view and finding this disclosure's body had no source file to read from — every other prose block in the app does | fixed — extracted into `database/content/skill-analysis/pipeline-notes.html`, verified byte-for-byte against the source before use |
| 178 | **Audit check 25 failed on prose, not code.** Its regex scans raw file text for `<Bar>`/`<Line>`/etc. without stripping comments (unlike every check built through the shared `scan()` helper, which does). `freq-chart.tsx`'s own doc comment — explaining WHY it does not use Recharts' `<Bar>` for an overlaid pair — contains the literal string `` `<Bar>` `` twice in prose, and both were counted as unanimated live marks | medium — the "reports FAIL when it should not" case is the inverse of the report's usual habit #2, and no less worth catching: a check that cries wolf on accurate documentation trains a builder to write vaguer comments or route around it, not to trust it | The build failed with two hits inside a file that has no JSX chart mark of any kind; reading the flagged lines showed they were both inside `/** ... */` | fixed — check 25 now runs its regex over `stripComments()`-filtered text, matching `scan()`'s existing convention. Negative-tested: still fails a real `<Bar>` missing the prop (injected, confirmed, reverted), still passes on `freq-chart.tsx`'s prose |
| 179 | `DATA.clusters` in the harvest ships in archetype-letter order (A, B, C, D, E, F: counts 15, 9, 4, 6, 14, 1) — not sorted by count. The phase spec's "sorted by n descending" reads like it could be describing the data; it is describing a requirement | low — the spec was right, this is logged only because it was verified rather than assumed, per the standing rule | Printing `DATA.clusters.map(c => c.n)` before writing the chart | fixed — `sortClustersByCount`, pure and unit-tested, with a test that pins the harvest's own letter-ordered baseline first so a future "oh, it's already sorted" assumption fails loudly |
| 180 | The Corpus table overflowed its container by 121px at 1024px — scrollable, not silently clipped (the container is `overflow-x-auto`), so a lesser case than #157/#164's class, but the same root shape: `hidden lg:table-cell` on the Seniority and Code columns SHOWS them at exactly 1024px, since the breakpoint means "visible at or above," not "hidden at or below" | low (an affordance existed; nothing was invisible) | Sweeping every scroll container on all four of this phase's routes at both desktop widths, the same probe habit 15b–15d used | fixed — moved to `xl:table-cell` (1280px), the first breakpoint actually hidden at 1024px |
| 181 | `figDemand`'s "zero of 49" and its aria-label's "49 job ads" are two separate hardcoded literals, both currently equal to `meta.jd_distinct` but neither reading it | low (correct today, the same frozen-count shape this whole phase group kept finding) | Checking the literal against `meta.jd_distinct` before porting it forward, per the now-standing habit | fixed — both derived; `DemandChart` takes `jdDistinct` as a prop rather than a literal |

One fact recorded rather than fixed: `CONTENT.categories` — the six archetype write-ups 15a
extracted into `categories.json` — has zero call sites anywhere in `analysis/dashboard.html`
(confirmed by `grep`), and none of phases 15a–15e's specs ask for a consumer. `getCategories`
(built in 15a) therefore remains unused in this app too, which is expected fidelity to the
source rather than a miss — recorded so phase 15f's audit doesn't rediscover it as dead code and
mistake it for a defect.

---

## Phase 15f — Design-system and accessibility audit for Skill Analysis

The closing phase of the whole `dashboard.html` port. `pnpm run audit` was already clean going
in; everything below is from the part no script can do — a visual sweep of all 13 new routes,
axe against all 13, and a keyboard pass — run for the first time since `visual-sweep.mjs` was
written scoped to the job board only.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 182 | `scripts/visual-sweep.mjs`'s `ROUTES` was a hardcoded 7-item array scoped to the job board, written before `/social` or `/skill-analysis` existed — the exact shape audit check 26 was fixed for in 15a (bug #151), just in a second tool that check's fix never reached. Running it against this phase's 13 routes required a manual `--routes=` override before this fix | medium (a sweep tool that only ever covers the app's oldest section is a check that quietly stops growing with the app — the same "reports ok when it should fail" risk #151 already named once) | Went to run the existing sweep against the new routes and found it had no way to include them | fixed — `ROUTES` now derives from the same three nav tables audit check 26 already reads (`nav.ts`, `social-nav.tsx`, `skill-analysis-nav.ts`), covering all 27 routes by default, with a `--routes=` override for a scoped run. This phase used the override to run only the 13 Skill Analysis routes |
| 183 | Every one of the 13 Skill Analysis routes flagged its own secondary sidebar nav (`SkillAnalysisNav`) as overflowing by a constant, content-independent 8px (`scrollWidth − clientWidth === 8`) in the sweep's `main *` overflow probe — "Method" (no badge) by the same 8px as "Elicitation 14 min" — in both light and dark, at both widths, 26/26 combinations | low, and confirmed harmless rather than assumed so | The sweep's own overflow probe flagged it 26 times running; a constant gap regardless of label length was the tell that it was not a text-overflow problem | not a bug, documented — `-mx-2`/`px-2` is the standard "let the active/hover pill bleed into the gutter" trick, already used identically by the app's own primary `Rail` (`rail.tsx:94`). `Rail` never tripped this because it sits OUTSIDE `<main>`, which is all the sweep's overflow probe scans; `SkillAnalysisNav` is the first nav nested INSIDE it. Confirmed by screenshot: the active pill renders cleanly inside the sidebar's own 20px padding, no visible clipping. Recorded as the sweep script's second known false positive, alongside the pre-existing stock-Checkbox one |
| 184 | Two real WCAG heading-order violations from axe, both in Skill Analysis's own new components: `scatter-table.tsx`'s "Capability"/"Legibility" score-key labels were `h4` sitting directly under the Diagnosis page's `h2`, skipping `h3`; `freq-chart.tsx`'s per-group headings were `h4` sitting directly under the Market page's bare `h1`, skipping both `h2` and `h3` | medium (axe: `moderate`, on the two densest reference tables/charts in the section) | `@axe-core/playwright` against all 13 routes, Agentation's dev-toolbar DOM excluded via `.exclude()` after confirming (by DOM inspection) that six OTHER violation categories it surfaced were entirely the toolbar's own markup, not this app's | fixed — both changed to `h3`; Market additionally gained an explicit `h2` ("Demand by capability") before `FreqChart`, which the heading level now correctly sits one below |
| 185 | Two more axe `heading-order` gaps, structurally different from #184: the Plan and Corpus pages each go straight from their own `h1` to a `h3` embedded INSIDE their Prose-rendered source content (`calendar.html`'s month recaps, `corpus-map.html`'s "How they relate"), with no `h2` of their own in between — unlike Findings/Diagnosis/Channels, which already wrap their Prose calls in a page-level `h2` | medium (same axe category as #184, different root: a missing page-level heading rather than a wrong component-level one) | Same axe sweep; confirmed the exact heading sequence per route by querying all `h1`–`h6` in DOM order before writing the fix, rather than guessing which page was missing what | fixed — both pages gained a real `h2` immediately before their `Prose` call ("What each month actually requires", "How the corpus was categorized"), matching the pattern the other three Reference/Read-once pages already use. Neither source content file was touched — the extraction stays byte-faithful; the fix is purely in how this app FRAMES that content |
| 186 | A recurrence of #133 (phase 13b): the Skill Analysis nav badge (`text-muted-foreground text-xs` on an active `bg-accent` link) measures 4.34:1 — the identical ratio #133 already found and left open, to the decimal. `--muted-foreground` against this preset's near-white surfaces is a shadcn PRESET characteristic this project does not override (audit check 21's boundary), not something introduced by this phase's new component | low (already an accepted, documented shortfall; this is the same finding surfacing in a new location, not a new defect) | Same axe sweep, `color-contrast`, `#737373` on `#f5f5f5` = 4.34 — checked against #133's own numbers before treating it as new | not fixed, by the same deliberate choice #133 already made — logged here so the recurrence is on record rather than silently absent from this phase's own findings |
| 187 | axe's `empty-table-header` fires on `moves.json`'s per-move Field/Value tables (`<th>Field</th><th></th>`, 6 instances) and on three Prose-rendered content tables (`corpus-map.html`, `corpus-patterns.html`'s or similar row-labelled tables in Market/Channels) whose first column is an unlabelled row identifier | low, and not this port's bug | Same axe sweep; verified against the raw extracted JSON/HTML before assuming it was introduced here — the empty `<th>` is present verbatim in `moves.json`, which 15a extracted losslessly from `CONTENT.moves` | not fixed — same reasoning #153/#168 already established for this class of finding: the source's own authored markup, and rewriting it (even just adding header text) would mean inventing content rather than porting it. `analysis/dashboard.html`'s own tables have the identical gap |

Axe was run WITHOUT excluding Agentation on the first pass and returned 82 "violations" across the
13 routes; every one of the six violation types (`button-name`, `label`, `link-name`,
`nested-interactive`, `region`, plus the `canvas` landmark warning) traced to the dev-only
Agentation toolbar's own markup (`div:has([class*="toolbarContainer"])`), confirmed by DOM
inspection before excluding it — not logged as a bug, since that widget ships in development only
and was never part of this port.

`prefers-reduced-motion` needed no fix: none of the hand-rolled SVG charts in this phase group
(`MoveTrack`, `ChannelTimeline`, `DumbbellChart`, `MovedScores`, `PlanTimeline`) use a CSS
`@keyframes` animation anywhere — confirmed by querying `getComputedStyle(el).animationName` on
every SVG descendant across five representative routes under a simulated `reduced-motion: reduce`
context, not assumed from the absence of an obvious animation.

Every chart has its `Figure` `tableView` disclosure: 8 confirmed live across the 6 routes that
carry one (Moves 1, Diagnosis 2, Channels 1, Scorecard 1, Cuts 1, Market 2) — the phase spec's own
count, verified by counting rendered "View as a table" text rather than assumed from the component
list.

## Unslop pass on `/jobs` (2026-11-25, outside the phase plan)

A visual polish pass on the job board, run with the `unslop` skill in polish mode: sentence-case
labels, spacing on the 4px grid, quieter histogram bars, and the fit cut drawn as the one
full-foreground mark on the chart. Three real defects surfaced while doing it.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 188 | The fit slider in `FilterBar` rendered about 40px wide, the width of its own `fit ≥ 60` label, though it was declared `w-48`: the stock `Slider` root's `data-horizontal:w-full` wins over a width passed through `className`, so the slider filled a wrapper that was only as wide as the label | minor (usable, but a 40px slider over a 0–95 range moves 5 points per 2px) | Screenshot of `/jobs` during the unslop audit | fixed — width moved to a `w-40` wrapper, slider keeps `py-2` to centre in the 28px control row |
| 189 | The `Comp ≥` select showed the raw value `0` where every other select shows `any`: Base UI's `SelectValue` renders the selected VALUE unless the root is given `items` to map it to a label, and `COMP_PRESETS` labels were only used inside the popup | minor | Same screenshot — one control read differently from its 13 neighbours | fixed — `items={Object.fromEntries(COMP_PRESETS)}` on the root |
| 190 | `FitHistogram`'s bars were plotted at each bucket's lower bound on a numeric axis, so every bar sat half a bucket right of its range: the 60 tick fell under the middle of the 60–65 bar instead of on the 55/60 boundary | minor (the threshold the chart exists to show was visually off by 2.5 points) | Drawing the cut as a `ReferenceLine` at `x = threshold` landed it inside a bar, not between two | fixed — bars plot at `bucket + BUCKET_SIZE / 2`; click handling still reads `bucket` |

## Full refresh (2026-11-25, outside the phase plan)

First refresh since 2026-09-15: board discovery re-run, full harvest, rebuild, import, and the
`/funded` and `/newgrad` lists re-researched. Backup of every overwritten file in
`../jobs/_backup-2026-11-25/`.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 191 | A tracked job that a refresh no longer lists became invisible: Pipeline is built from the harvest and only then given statuses (`pipeline-view.tsx:39`), so the job dropped off it, while its `state.json` record survived holding only `{status, applied, note}` — no company or title to recognise it by | medium (silent loss of visibility of exactly the jobs you acted on; no data was lost, and no job was tracked yet so nothing was hit) | Asked by the user before the refresh ran; traced through `mergeStatus` and `JobRecordSchema` | fixed — `import_harvest.py` `carry_forward()`: a tracked job missing from the new harvest is copied from the previous `jobs.json` with `live: "closed"` and `lastSeen`, its description kept; untracked jobs still drop. 8 unit tests in `scripts/test_import_harvest.py` |
| 192 | `harvest_all.py` fetched Greenhouse boards with `?content=true` (every job's full description) under a 25s timeout at 14 workers; slow or large boards timed out and `fetch()` reports a failure exactly like an empty board, so **71 design roles at 36 companies** (Okta, Samsara, Justworks, Earnin…) silently vanished from the harvest | severe (wrong output shipped: live roles reported as gone, with nothing in the output to say so) | A post-harvest check re-fetched, one at a time, every board that had design roles in September and none now: 23 still had them, all Greenhouse | fixed for this harvest — every Greenhouse board with no rows re-fetched at 3 workers through `harvest_all.fetch()` itself and the rows added to the chunk files; the remaining 228 verified (180 no design roles, 33 empty, 15 board gone). **Fixed permanently** by `scripts/refresh.py` (step 4), which every refresh now goes through: every board that returns nothing is re-fetched at 3 workers. The pipeline's own code is still unchanged |
| 193 | `refresh.sh` hard-codes harvest ranges ending at 1200 and `consolidate.py` reads four fixed file names ending `all-900-1200.json`, so any board past index 1,200 in `resolved-all.json` is skipped twice, silently | medium (latent: 1,142 boards today) | Reading both scripts before merging discovery results | fixed — `scripts/refresh.py` fetches every board itself and writes rows into the four chunk files `consolidate.py` reads by board index, the last one open-ended (`chunk_file_for`, unit-tested past 1,200) |
| 194 | Board discovery under-reports: the three probe scripts cover `universe-seed`, `-wide` and `-vc` but nothing re-probes `universe-yc` (139 boards in `resolved-all.json` came from it), and at ~70 concurrent requests 18 of 20 sampled "not re-found" boards were in fact live | low (discovery only ADDS boards, merged as a union, so a miss costs a new board, never an existing one) | Sampled 20 of the 296 boards the probes did not re-find | mitigated — merge is a union that keeps every existing board (`merge_boards`, unit-tested), now run on every refresh; `universe-yc` still has no probe |

`/funded` and `/newgrad` were re-researched by two background agents, then checked here before
install: every `has_design_role` claim with an ATS board re-fetched (41/41 agree once a regex
blind spot — "Member of Design Staff" — is accounted for), two source articles fetched in full,
and the four eligible product-design new-grad postings re-read from their own APIs. One
correction made: Thatch's `round` was inferred as `series-c`; TechCrunch does not name it, so it
is `undisclosed`.

## Refresh button (2026-11-25, outside the phase plan)

`scripts/refresh.py` orchestrates the whole refresh; the rail's **Refresh jobs** button and
`pnpm refresh` both run it. Unit tests passed first time; both bugs below were found only by
clicking the real button in the running app and following a full run.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 195 | Clicking **Refresh jobs** started the run, but the button went straight back to "Refresh jobs" with no progress: `startRefresh` returned right after `spawn`, the panel's first poll landed before Python had written `running`, read the previous status, and stopped polling | medium (the run worked; the UI said it had not started, inviting a second click) | Playwright clicking the real button: the rail read "Refresh jobs" 20s in while `status.json` said step 2 | fixed — `startRefresh` waits (up to 10s) until `status.json` says `running` with the child's own pid, and reports the script's real exit reason if it ends first |
| 196 | The rail said "Jobs refreshed yesterday" for data imported that day: the layout's `today` was `toISOString()` (UTC), while the importer stamps `importedAt` with the local date — so every evening in New York the two disagree by a day | minor | Same run, at 20:26 EST (01:26 UTC the next day) | fixed — `today` is the local date (`toLocaleDateString("en-CA")`) |
| 197 | The first real run reported **success** with 465 roles against 788: all 737 Ashby boards returned `[]`. Ashby answers a rate-limited request with an empty job list, so a throttled platform is indistinguishable from boards with no openings — and the slow re-check, run immediately, was throttled too. Discovery's ~30k requests straight before the harvest triggered it. The import went through, so the app briefly held the bad harvest | severe (wrong output shipped: 336 live roles reported gone, under a green "done") | The same end-to-end run; the summary's "336 gone" was implausible, and the raw files showed `[]` for every Ashby board while the API served jobs minutes later | fixed — data restored from the run's own step-1 backup; three guards added, each unit-tested against this run's numbers: a 60s pause after discovery; `throttled_platforms` (a platform with 20+ boards under 25% non-empty) triggers slow re-fetch passes after 90s and 180s waits, then fails the run if still refused; `harvest_looks_wrong` refuses to import a build under 60% of the previous total |

After #197, the five tests that pinned literal harvest counts (841, then 788, then 789 rows; 553 passing the defaults; 330 "design system" matches) were rewritten to recount from `database/harvest/` independently, since a refresh button would break a literal on every click; and `refresh.py` now rewrites the README's harvest figures after each import (`update_readme_figures`, mirroring audit check 28's patterns, 4 unit tests).

## Home overview (2026-11-25, outside the phase plan)

`/` stopped redirecting to `/jobs` and became Home: a "Needs attention" list built from every
section, then Apply, Plan and Research bands. The logic is one pure function,
`buildOverview` (`src/lib/overview.ts`, 14 unit tests); both bugs below were found by loading the
page, not by the tests.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 198 | Home crashed on the server with `parseAsString.withDefault is not a function`: `src/lib/filters.ts` imported its parsers from `nuqs`, whose entry under the react-server condition carries no parsers, so the default-filter count could not be computed in a Server Component. Every existing caller was a client component or a test, which is why nothing had hit it | medium (the whole page 500'd) | First render of `/` in the running app; the unit tests ran in plain Node, where `nuqs` resolves to the full build | fixed — `filters.ts` imports from `nuqs/server`, which exports the same parser objects and is safe on both sides; `/jobs` re-checked |
| 199 | The Social card read "Week 1: a1": a week's `big` field is an idea id, not text | minor | Screenshot of the first render | fixed — resolved to the idea's title, as the Weeks view already does; covered by a unit test |

## Full-width layouts (2026-11-25, outside the phase plan)

Measured at 1440px, 18 routes stopped at 57–92% of the content width because each section capped
its pages (`max-w-2xl`/`3xl`/`4xl`/`5xl`). Tool pages now fill the width with grids; long-form pages
use one primitive, `Spread` (`src/components/layout/spread.tsx`: text left, figures right and
sticky, decided by a container query) and `Pair` (independent blocks two across). Every route
re-measured at 92–100%, and the visual sweep is clean apart from its two documented false positives.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 200 | Most pages capped their whole layout at a reading width, so at 1440px Social stopped at 57%, Skill Analysis at 74–82% and Home at 88% of the space, with an empty band on the right | medium (the user's read: "not polished or unfinished, or AI slop") | The user; then measured per route with Playwright, counting only rendered text and visual boxes | fixed — page caps removed; `Spread`/`Pair` on the reading pages; grids for weeks and books; paragraphs keep `max-w-prose` |
| 201 | The first `Spread` split at the `xl` viewport breakpoint with a fixed 68ch text column. On Skill Analysis, which sits beside a second nav, that left the figure column ~190px: the waffle and 2×2 shrank and the key figures wrapped word by word | medium (self-inflicted, same session) | Screenshots of Findings and Now after the first pass | fixed — a container query on the block's own width (`@3xl`, `@4xl` for `Pair`) and a 3:2 split |
| 202 | Fixed-size SVG charts (Cuts' demand chart) scale with their box, so placing one in the narrow column shrank its labels to ~6px | minor (self-inflicted) | Screenshot of Cuts | fixed — Cuts puts the chart in the wide column and the kill list in the narrow one |
| 203 | `/pipeline` logged a Base UI console error on every load: its empty-state "Open the board" was a `Button` rendering a `Link`. The obvious fix, `nativeButton={false}`, silences it but gives the link `role="button"`, so it would be announced as a button; the pipeline test caught that | minor (pre-existing; console noise, then a near-miss a11y regression) | The visual sweep's console check, which was already flagging it | fixed — a plain `Link` styled with `buttonVariants` |
| 204 | The unslop pass widened the jobs table's Status column 76 → 88px, which pushed the virtualised table 3px past its container at 1440px and gave the board a horizontal scrollbar | minor (self-inflicted in the unslop pass) | The visual sweep's overflow check (`TABLE 1171 > 1168`) | fixed — Live column 64 → 56px; table scroll width equals client width at 1440 and 1920 |
| 205 | Running `npx prettier` on two pages reflowed them to Prettier's default 80 columns; this project has no Prettier and uses 100 | minor (self-inflicted tooling) | The diff | fixed — both files restored from git and the edits reapplied by hand |
| 206 | Home's "Needs attention" rows used the `-mx-2` hover bleed, so each row overflowed its section by 8px (the visual sweep's overflow check) | minor (self-inflicted) | The visual sweep | fixed — the bleed removed; rows pad inside their own box |

## Design-skill polish: labels, type, badges (2026-11-25, outside the phase plan)

Items 1–3 of the plan drawn from the installed `emil-design-eng` and `design-taste-frontend` skills:
one formatter (`src/lib/labels.ts`) for every stored code that reaches the screen (`mid` → Mid,
`series-a` → Series A, `none-open` → Closed this cycle, `any` → Any, `ashby` → Ashby); one type scale
(every page title 30/500, section headings 500, no uppercase tracked labels, sentences at 14px with
12px kept for meta); pill badges on Funded, New Grad, Companies and the Idea bank replaced by quiet
text. Status labels are sentence case wherever they stand alone and stay lower case mid-sentence.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 207 | Bug #204's fix took 8px from the Live column, which truncated Live's own header to "L…" | minor (self-inflicted, one fix later) | Screenshot of `/jobs` after the label pass | fixed — Live back to 64px; Seniority 110 → 102 pays the 8px instead (its longest label is "Not stated"); no header truncates and the table fits at 1440 |
| 208 | A role whose location is "Remote" showed "Remote" twice in the Location cell (location, then workplace). The lower-case "remote" had disguised the repetition | minor | A test failing with "Found multiple elements with the text: Remote" once the labels were capitalised | fixed — the workplace line is dropped when it only repeats the location; a test covers it |

## Motion, stress test and design rules (2026-11-25, outside the phase plan)

Items 4–6 of the design-skill plan. Motion: one strong ease-out and ease-in-out in the theme
(documented as globals.css addition 2), named transition properties, a 0.97 press, instant
neighbouring tooltips, a 150ms fade for the role panel and none when it opens from the keyboard,
and reduced motion that keeps fades. Stress test: the installed `break-ui` skill's dev-only
toggle (`?data=worst|empty|one|huge`, `src/lib/dev/worst-case.ts`), fed plausible values (the
harvest's own longest title and location, its oldest posting, its comp ceiling). Rules: the
user's corrections written to DESIGN.md, four of them as audit checks 31–34, each proven to fail
on a planted violation.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 209 | The role panel truncated its own title, the one place the full title is read | medium | break-ui worst case | fixed — wraps; the title gets its own full-width line above the status select |
| 210 | Company and role were cut at one line in the table with no way to read the rest | medium | break-ui worst case | fixed — two lines then clamped, full text on hover; the first attempt was hard-clipped by the stock cell's `whitespace-nowrap`, caught on the screenshot |
| 211 | The Posted cell cut a date mid-value ("1d · due 202…") | minor | break-ui worst case | fixed — "due Dec 1" |
| 212 | Home printed counts without separators ("1284 imported records", "12840 companies") | minor | break-ui worst case | fixed — `count()` everywhere a count is shown |
| 213 | Hard-coded plurals: "1 roles tracked", "1 companies", "1 of 1 roles", "of 1 plan moves" | minor | break-ui "One" | fixed — `plural()` / `noun()` with the plural given |
| 214 | An empty harvest said "No roles match these filters", sending you to look for a filter | minor | break-ui "Empty" | fixed — "No roles yet", pointing to Refresh jobs |
| 215 | The panel's deadline read "2026-12-01 (stated)" | minor | break-ui worst case | fixed — "1 Dec 2026, stated in the posting" |
| 216 | At 1024px Fit and Status, the board's two most important columns, were off-screen behind a sideways scroll | medium | break-ui at 1024 | fixed — below 1280px Platform, Posted and Live are hidden instead (all three remain in the panel) |
| 217 | An empty Home showed columns of zeros ("0 of 0 plan moves done") | minor | break-ui "Empty" | fixed — a "nothing yet" line per empty section |
| 218 | At 150% text size the fixed-pixel columns truncated their own headers ("Se…") and the P badge | minor | break-ui zoom check | fixed — column widths in rem; at large text the table scrolls sideways instead of cutting anything |
| 219 | The stock `tabs` and `badge` components still used `transition-all` after the motion pass | minor (self-inflicted, missed in item 4) | Measuring what the proposed audit check would flag | fixed — and audit 34 now prevents it |

Also found, not this app's bug: the scraper cuts locations at 90 characters
("…Emeryville, CA (Hybrid);"), so the full location never reaches the app.

## Sidebar restructure (2026-11-26, outside the phase plan)

The user's new sidebar. Home and Social stand alone at the top. Work and Research merge into Job
(Open roles, Pipeline, Recently funded, New Grad 2027, Companies). The skill analysis's
secondary sidebar becomes a Skill section of three items (Action, Analysis, Reference: the old
Work, Read once and Reference groups), each opening its views as tabs like `/social`. Old
Reference becomes Others (Method, Design system). Section headings are 10px capitals: the
user's call, written into DESIGN.md as the one exception to sentence case, with audit 33
exempting only `rail.tsx`. URLs are unchanged (`/skill-analysis/<view>`).

Also removed, at the user's request: the dev-only stress-test toggle and its `?data=` switch
(`src/lib/dev/worst-case.ts`, `src/components/dev/data-toggle.tsx`). The user had not asked
for it to stay on screen. The fixes it led to (#209–218) stay; the user will ask if they want
a stress pass again.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 220 | Four new nav tests failed on their own assumptions: link text carries the trailing space that keeps a badge apart in the accessible name, and the rail's tagline is also a `<p>` | minor (self-inflicted, tests only) | First test run | fixed — trimmed text, headings selected by their class |
| 221 | `/import` logged two Base UI console errors: its empty states rendered a `Button` as a link, the same defect #203 fixed on the pipeline page but missed here | minor (pre-existing) | Console check during the page-header change | fixed — links styled with `buttonVariants`, as in pipeline-view |

Page headers (same day): one `PageHeader` for all 27 pages, replacing 22 hand-written copies. A
title of 20 characters or fewer sits beside its helper text; longer titles (5 of them) keep it
underneath. Audit 35 fails on a hand-written `<h1>`, proven on a planted probe.

Collapsible sidebar (same day): a button beside the logo, or ⌘\\ / Ctrl+\\, collapses the
sidebar. First built as a 44px strip holding the expand button; the user asked for the whole
width, so it is now only a 26px floating button 4px from the corner, inside the 32px gutter
every page keeps (measured on six pages: it ends at 30px, content starts at 32px). A cookie keeps it
collapsed across pages and reloads; the layout reads it, so there is no flash of the full
sidebar. No width animation (a frequent toggle, DESIGN.md › Motion).

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 222 | The collapse button sat on a grey box while the sidebar was open: the stock ghost button shades itself when `aria-expanded` is true | minor (self-inflicted) | Screenshot of the open sidebar | fixed — attribute dropped; the label says which way it goes |

## Open roles: status, posting and the Live column (2026-11-26, outside the phase plan)

Reported by the user after trying the table.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 223 | The Status column drew a faint empty circle on every untouched role (553 of them) and an icon alone on the rest, so it said nothing without hovering | moderate | User report | fixed — the icon and the status name once set; untouched rows say "Untouched" in quiet text (first left blank, which read as a missing value; the user asked for the word); column 88 → 128px |
| 224 | An icon-only status badge sat 3px right of centre (7px left, 1px right): the badge's own `has-data-[icon=inline-start]:pl-1.5` outranked `px-0` | minor | User report, then measured | fixed — `has-data-[icon=inline-start]:pl-0` in the icon-only case (still used on /system) |
| 225 | The filter labelled "Status" filtered whether the POSTING is live, while the column labelled "Status" is your application status: two meanings for one word | moderate | User report | fixed — the filter is now "Posting" |
| 226 | The Live column was empty under default settings: it marked only closed or unverified postings (16 of 789), and the default Posting filter hides exactly those | moderate | User report | fixed — column removed; the Posted cell says "62d · closed" or "unverified" instead |
| 227 | Saved job ads store the workplace code as their location, so the cell read "onsite" above "On-site" | minor (pre-existing) | Screenshot of the closed-roles view while fixing #226 | fixed — a location equal to the workplace code shows the label, once |
| 228 | Posted joined days and note with a dot ("27d · aging"), unlike Seniority and Location, which stack | minor | User request | fixed — days on top, note underneath |
| 229 | Changing a status meant opening the panel, changing it, and closing the panel again | moderate | User request | fixed — the Status cell is a picker (plain text until hovered); its clicks and keys stop at the cell so they neither open the panel nor move the row focus |
| 230 | An empty band to the right of the last column on wide screens | minor | User report | fixed — Role grows into spare width; AI-facing moved out of the Role cell into its own column |
| 231 | Columns hid below a 1280px WINDOW, ignoring the sidebar: from 1280 to 1440px with it open the table still scrolled sideways, and with it collapsed columns hid for no reason | moderate (pre-existing) | Measuring the new widths at seven window sizes | fixed — the board measures its own width and hides Platform, Posted and AI-facing only when it lacks room |
| 232 | The new AI-facing header truncated to "AI-faci…" at 88px; the first truncation check only looked at whole cells, not the clipped span inside the sort button | minor (self-inflicted) | Screenshot | fixed — 96px, and the check now walks every text element |
| 233 | At 1024px with the sidebar open the table still scrolls sideways by about 136px even with three columns hidden; it did before this change too | minor (pre-existing) | Same measurement | accepted by the user — sideways scroll is fine at that width, provided P, Company and Role stay pinned, which they now do (sticky, opaque, with a hairline once scrolled) |

## Open roles: compact filters (2026-11-26, outside the phase plan)

The user's design: every filter is one button that shows only its name until set, then its name
and value with a × to clear it. Search keeps a magnifying glass instead of a label. Fit, Comp
and Hide actioned became buttons too (Fit's slider sits in a popover), and the active-filter
chip row was removed since the buttons show their own values; the count and Reset share the
sort line, the sort on the left and the count on the right, and the divider under the filters
went too. Space above the table: 206px → about 120px at 1440px.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 234 | Choosing "Any" for Posting worked until a reload or a shared link, then silently became Live again: Live is the default, and `?live=` failed to parse | moderate (pre-existing) | Testing the new Posting button's × | fixed — an explicit `all` value (`?live=all`), with a test that it survives a reload |
| 235 | The role panel is 384px wide on every screen from 640px up, not the 512px its code asks for: the stock sheet's `data-[side=right]:sm:max-w-sm` is more specific than `role-sheet.tsx`'s `sm:max-w-lg`, so tailwind-merge keeps both and the stock cap wins | moderate (pre-existing) | Measured when the user asked how wide the panel is (600 → 450px, 1024/1440/1920 → 384px) | fixed — 30% of the window (the user's rule) with a 320px floor, written with the stock variant so it replaces the cap instead of stacking: 432px at 1440, 576px at 1920 |

## Unslop pass across the app (2026-11-26, outside the phase plan)

The `unslop` skill run page by page in polish mode (`/pipeline`, `/funded`, `/newgrad`,
`/companies`, then the five Social pages, then the Skill pages' Action, Analysis and Reference tabs, then the Others pages `/method`, `/system` and `/import`), with the records in `unslop/<route>/`. Rows here are defects found on the way,
not style choices.

| # | Bug | Severity | How found | Status |
|---|---|---|---|---|
| 236 | `/pipeline` broke two DESIGN.md rules: its empty state's full sentences were 12px (the stock `EmptyDescription`), and its group counts were built by hand instead of `plural()`, so a group over 999 would lose its thousands separator | minor (pre-existing) | Unslop audit of `/pipeline` | fixed — `text-sm/relaxed` on the description, `plural(rows.length, "role", "roles")` |
| 237 | The `/funded` lede called the companies with no design role "the interesting half", but they are 36 of 56; the raise dates under it showed the stored form `2026-11` while the lede wrote "Nov 2026" | minor (pre-existing; a wrong claim in the copy) | Unslop audit of `/funded` | fixed — the lede drops "half", dates go through a new `monthLabel()` |
| 238 | On `/newgrad` the verdict icon (check, cross, question mark) was `aria-hidden`, so on the 18 cards whose finding states no verdict word, a screen reader never heard whether the company was eligible | moderate (pre-existing; accessibility) | Unslop audit of `/newgrad` | fixed — `role="img"` with an `aria-label` (Eligible, Not eligible, Eligibility unclear) |
| 239 | `/companies` printed stored codes in its Stage column (`late-stage`, `series-b`, `public`) because the cell read `funding.stage` directly, and team sizes without a thousands separator (`7000`) | minor (pre-existing; DESIGN.md › Copy) | Unslop audit of `/companies` | fixed — Stage through `roundLabel()` (gains Late stage, Public, Growth), team through a new `teamSize()`; the same raw stage showed in the role panel's Company tab on `/jobs` (`company-tab.tsx`), fixed the same way |
| 240 | The idea panel on every `/social` page was 384px wide, not the 512px `idea-sheet.tsx` asks for (same cause as #235: the stock `data-[side=right]:sm:max-w-sm` beats `sm:max-w-lg`); in that width the title was cut to ~25 characters and "mark as posted" ran under the close cross | minor (pre-existing) | Unslop audit of `/social/ideas`, panel opened by URL | fixed — the role panel's width rule (30% of the window, 320px floor) and its header layout: title on its own line, button under it, `pr-8` |
| 241 | The idea panel's Platform row printed stored codes ("linkedin, x") | minor (pre-existing; DESIGN.md › Copy) | Same | fixed — new `socialPlatformLabel()` in `labels.ts`, also used by the filter bar instead of its own map |
| 242 | The idea bank's three filter selects were 24px tall in a 28px bar: `SelectTrigger size="sm"` sets `data-[size=sm]:h-6`, which beats the `h-7` passed in `className`. The Skill corpus table's filter had the same | minor (pre-existing) | Unslop screenshot of `/social/ideas`: the select labels sat 4px below "Search" | fixed — both drop `size="sm"`; the default size is 28px |
| 243 | `/social/weeks`' shipped button was 24px (`size="sm"`) beside its 28px result field | minor (pre-existing) | Unslop screenshot of `/social/weeks` | fixed — default button size |
| 244 | My own: the `/social/ideas` unslop record said `mark-posted-button.tsx` is also used on `/social/weeks`; it is used only in the idea panel | minor (a wrong claim in a record) | Reading `week-row.tsx` during the `/social/weeks` run | fixed — the sentence in `unslop/social/ideas/README.md` corrected |
| 245 | On `/skill-analysis/moves` the six cards' bodies and the artifacts table rendered with browser defaults (centred bold headers, no row rules, 700 weight, "40-60" wrapping): the cards asked for a `longform` class that no stylesheet defines, and the artifacts block never went through `Prose` like every other stored fragment | minor (pre-existing; DESIGN.md type rules) | Unslop audit of `/skill-analysis/moves`, cards opened in a headless browser | fixed — both render through `Prose`; the cards keep their label column |
| 246 | On `/skill-analysis/gaps` the legends of the capability scatter and the Pareto showed no swatch for either series: the swatches read `--color-legibility`/`--color-capability`, which `ChartStyle` defines only under the chart's own `[data-chart]` box, and both legends sit outside it, so the backgrounds were undefined | minor (pre-existing; the key to the page's two charts was missing) | Unslop screenshot of `/skill-analysis/gaps` | fixed — swatches use the theme utilities `bg-chart-5 dark:bg-chart-1` and `bg-chart-2`, the same tokens as the charts' config |
| 247 | My own: on the `/skill-analysis/queue` run the new wrapper around the stat row was committed with its inner block un-indented; I assumed `pnpm exec prettier` had formatted it, but the project has no Prettier and the error went to `/dev/null` | minor (formatting only) | Reading `queue-view.tsx` while editing the Diagnosis charts | fixed — re-indented by hand in the `/skill-analysis/gaps` commit |
| 248 | The Calendar strip on `/skill-analysis/plan` drew the 15 Dec reweight line and its label in `--destructive` red: a planned decision date, not a failure, while DESIGN.md › Colour keeps that token for status | minor (pre-existing; DESIGN.md › Colour) | Unslop audit of `/skill-analysis/plan` | fixed — foreground colour, weight 500 |
| 249 | The Scorecard's last stored paragraph (`caveat.html`) read "The your answers were discursive" | minor (pre-existing; a typo in stored text) | Unslop audit of `/skill-analysis/score` | fixed — "Your answers were discursive" |
| 250 | On `/skill-analysis/elicit` the moved-scores chart cut off its longest reason ("you caught two things the agent misse") at the drawing's right edge: the 200-unit column right of the "4" tick was narrower than the text | minor (pre-existing; a figure's text clipped) | Unslop screenshot of `/skill-analysis/elicit` | fixed — the reason column is 216 units; the plot narrows by 16 |
| 251 | The `/skill-analysis/corpus` table printed the stored seniority codes as-is ("unspecified", "mid, 3 yrs") in its Seniority column and filter, the one field of the table that skipped a label map | minor (pre-existing; DESIGN.md › Copy) | Unslop audit of `/skill-analysis/corpus` | fixed — cells and options go through `seniorityLabel()` ("Not stated", "Mid, 3 yrs") |
| 252 | The stored Skill Analysis text had grammar broken by an old "corpus" → "job ads" and "I" → "you" rewrite: "this job ads cannot show change", "This job ads is 47 full-time…", "across the whole job ads", "Most of the 49 job ads is silent", "you clears", "Where you stands" | minor (pre-existing; copy) | Unslop audit of `/skill-analysis/market`, then a grep of `database/content/skill-analysis/` | fixed — 21 phrases in `corpus-patterns.html`, `corpus-evolution.html`, `type-c.html`, `elicitation.json` and `categories.json` (unused by any page today); the elicitation record's length lock is 21971 |
| 253 | The Market page's cluster chart cut off every count and share: they sat right of a 260-unit bar track, starting at x=470 in a 460-wide drawing | minor (pre-existing; a figure's numbers missing) | Unslop screenshot of `/skill-analysis/market` | fixed — track 196 units, so the share ends inside the drawing |
| 254 | The demand chart on `/skill-analysis/cuts` drew the two zero-demand skills, their stop lines and "zero of 49" in `--destructive` red at weight 600: a finding, not a failure, while DESIGN.md › Colour keeps that token for status (same as #248) | minor (pre-existing; DESIGN.md › Colour) | Unslop audit of `/skill-analysis/cuts` | fixed — foreground ink, weight 500; the stop line instead of a bar still marks them |
| 255 | The Cuts kill list spoke about the user in the third person ("He has three", "His own named cut") and in "JDs" shorthand, beside a stored table that says "You have three" and "job ads" | minor (pre-existing; copy, and DESIGN-wide the user is "you") | Unslop audit of `/skill-analysis/cuts` | fixed at display (`addressed()` in the page): `database/harvest/` is git-ignored and was extracted once from a file outside the repo, so the stored text stays as it is |
| 256 | On `/skill-analysis/method` the note '"AI" was misread as "Al" in 48 of 57 files' rendered as two identical words: the app's sans draws capital I and lower-case l the same, so the OCR finding read as nonsense | minor (pre-existing; copy legibility) | Unslop audit of `/skill-analysis/method` | fixed — both in `<code>` (mono tells them apart) plus "(lower-case L)" in `pipeline-notes.html` |
| 257 | On `/method` the platform chart's note said "The 23 corpus rows" beside a bar showing 34, and the lede said "Two companies could not be harvested" above Tractian, whose own note says it was reached and is in the list; both counts were typed in by hand | minor (pre-existing; wrong claims in the copy) | Unslop audit of `/method` | fixed — the note takes `by_platform.corpus`, the lede says the companies "have no public job-board API" with the count from `meta.unreachable` |
| 258 | The platform chart on `/method` and `/system` (`platform-bars.tsx`) and its table view printed stored ATS codes (`ashby`, `corpus`, `smartrecruiters`) though `platformLabel()` already existed | minor (pre-existing; DESIGN.md › Copy) | Unslop audit of `/method` | fixed — both go through `platformLabel()` in the shared component |
| 259 | My own: the first version of the new `/method` lede rendered "belowhave": a JSX line break before `{noun(…)}` drops the space | minor (introduced and fixed in the same run) | After screenshot of `/method` | fixed — `{" "}` before the line break |
| 260 | `/system` said the 789-row table renders status badges icon-only and captioned the icon-only row "as rendered in the table", but the table's status cell shows the label; `showLabel={false}` is used by no page | minor (pre-existing; the design system page documented something that no longer ships) | Unslop audit of `/system`, checked against `status-select.tsx` | fixed — the lede names where badges ship with labels; the row is captioned as the compact form, unused today |
| 261 | `/system` titled its `--success` section "The one addition beyond the preset", while `globals.css` marks two additions (`--success` and the motion tokens, 2026-11-25) | minor (pre-existing; stale claim) | Unslop audit of `/system` | fixed — "The colour addition beyond the preset"; a motion section left as a suggestion |
| 262 | The `/import` question cards printed stored codes (workplace `hybrid`, liveness `closed`, staleness `very-stale`, the status `save-later` in the fan-out note) and stored dates (`posted 2026-08-20`), and the finished state said "All N record(s)" | minor (pre-existing; DESIGN.md › Copy; not visible without a pending file) | Unslop audit of `/import`, from the source | fixed — the label helpers, `longDate()`, `plural()`/`noun()` and `count()`; the import-view test asserts the new date |
| 263 | The `/import` empty states set full sentences at 12px (stock `EmptyDescription`, as #236), and the import command broke mid-word at `ls-export-` | minor (pre-existing) | Unslop screenshot of `/import` | fixed — `text-sm/relaxed`; the command does not wrap from `sm` up |

## Open roles: filter menus (2026-11-30, outside the phase plan)

| # | Defect | Severity | How found | Resolution |
|---|---|---|---|---|
| 264 | The filter chips' dropdown menus were exactly the chip's width (stock `SelectContent` uses `w-(--anchor-width)`), so long options were cut off: the Archetype menu showed "A — PD, no code exp…" | minor (introduced with the compact chips, #229-era) | The user, on `/jobs` | fixed — `w-auto min-w-(--anchor-width)` on the chips' menus; measured: 0 of 7 archetype options clipped |

## Updated context, arsh-context-2.md (2026-12-01, outside the phase plan)

| # | Defect | Severity | How found | Resolution |
|---|---|---|---|---|
| 265 | Rescoring with `pnpm run build:data` + `import:db` (no new fetch) stamped today as the harvest date (`generated`, `pipelineGenerated`, `importedAt`), so the sidebar said "Jobs refreshed today" when the jobs were last fetched on 2026-11-25. The server's harvest memo is keyed on `buildId`, so a hand fix to the dates did not show until `buildId` changed too | moderate (a false freshness claim) | Screenshot of `/pipeline` after the rescore | worked around in the data: the three dates set back to 2026-11-25 and `buildId` re-hashed; a real refresh on 2026-12-01 then made the date true. The pipeline itself still stamps the rebuild date, so a rescore without a fetch needs the same fix-up until `gendata.py` takes the date from the harvest |
| 266 | The fit breakdown's note assumed a 100 cap ("Sums to 102, capped at 100"). Once `score.py` scales the sum from 107 to 100, it would have printed a wrong explanation on almost every role | minor (caught before it shipped) | Reading `role-tab.tsx` while adding the location component | fixed — `fitSumNote()` says "N of 107 points, scaled to M out of 100", or "held at M" for engineering and brand roles; tests cover both |
| 267 | DoorDash had no roles in Open roles at all: discovery had probed `doordash` on Greenhouse, but the board is `doordashusa`, so its 402 jobs were never fetched. New Grad 2027 already cited that board | moderate (a whole target company missing) | The user asked whether DoorDash was in Pipeline | fixed — `doordashusa` added to `resolved-all.json` (union-only, so refreshes keep it); 11 DoorDash design roles now in Open roles |
| 268 | `score.py` read a start date with a year and no month ("start full-time in 2027") as January, so the March 2027 cut-off dropped DoorDash's Product Design, Entry-Level (2027 start), a role the New Grad research marks as one you can apply to | moderate (silently dropped an eligible role) | Tracing why that role was missing after the refresh | fixed — a year alone is tested at its latest month and stored as just the year; only Astranis's "Winter 2027" intern role is still dropped, correctly |
| 269 | New Grad 2027 cards could not take a status, so an application to a programme had nowhere to go and never reached Pipeline | minor (missing feature, the user's request) | The user, about DoorDash | fixed — a picker on the 16 cards with a programme; a card whose posting is in Open roles shares that role's record, others store `newgrad_<company>`; Pipeline, the change log, `verify-db` and the importer all handle those ids |

---

## Open

**A bug parked here is not forgiven, it is scheduled.** The `Owner` cell names the phase that
must close it, as a literal `` `phase-N` `` token. **Audit check 30 fails the build if an item is
still open while its owning phase is marked done in `BUDGET.md`** — so the plan cannot reach its
final phase with anything left in this table. That is the whole point: finishing the plan and
being free of known bugs are the same event, enforced rather than promised.

| # | Item | Severity | Owner | Why it waits |
|---|---|---|---|---|

*(Empty. #168 was the last one, closed in 15e — see that section above.)*

---

## What this table says about the process

Twenty of eighty-one were caught by an automated gate. The rest came from four habits, each of
which earned its place here:

1. **Probe after the gates go green.** #19 and #21 were invisible to every check.
2. **Negative-test every new check.** #14 — a check that reports `ok` when it should fail is
   worse than no check, because it is trusted.
3. **Read the source, not the plan.** #22, #24, #25, #28. The plan was wrong four times about
   data that was sitting on disk the whole time.
4. **Look at the rendered output.** #3 and #6 were both invisible to structural assertions.
5. **Read the test counts, not the colour.** #30 — `18 skipped` is not `18 passed`, and a
   verification step that silently does not run is indistinguishable from one that passed.
   #38 and #40 are the same failure in two other costumes: a route that was never built, and a
   command that does not exist on this OS. #47 is a fourth. **Before trusting a green result,
   confirm the thing you meant to test actually ran.**
6. **A dependency can resolve to a different major than the plan assumed.** #45 — `pnpm add`
   installed a v9 with a rewritten API; the spec (and every later phase referencing
   `SortingState`/`sortDescFirst`) was written against v8. Pin the version the plan actually
   targets rather than silently adapting the plan to whatever installs.
7. **A structural check cannot catch a redundancy between two correct-by-themselves cells.**
   #52 — both Posted and Deadline rendered exactly what their code said to; the problem was only
   visible by reading them side by side on a real row, which is why "look at a screenshot" stays
   a phase-closing requirement even after 200+ tests pass.
8. **Ask what would still pass if you deleted the fix.** #55 — a suite can be green, thorough,
   and structurally incapable of failing on the exact risk the phase exists to address. Driving
   a feature through controlled state tests the output while bypassing the decision.
9. **A function that "looks equivalent" to the right one usually is not.** #57 and #58 are
   both this: `toggleSorting()` without `multi` and `setSorting(DEFAULT_SORTING)` both read as
   correct at a glance and both take a different branch than intended. Work through the
   library's actual branch logic before trusting an API call reads as obviously right.
10. **A mutation that survives is not automatically a gap.** #62 — check whether the mutated
    code path is actually reachable before concluding the test is weak. Sometimes the language
    itself already makes two forms equivalent, and the right fix is a comment, not a new test.
11. **When a bug survives every reasonable reset (DOM, URL, module registry) but only in combination, look at the exact SHAPE of the code, not the environment.** #64's actual cause was two separate `act()` calls per transition instead of one — a code-pattern bug that happened to only manifest under specific cross-test timing, which is why resetting state around it kept failing to help.
12. **React's hydration comments break naive text regexes.** #69 is the fifth instance of a
    verification method itself being the false negative (after `grep -c`, `<tr` substring
    counting, and two others) — always re-check with a comment-tolerant pattern or an
    independent recount before concluding a rendered value is missing.
13. **A cache with two independent freshness mechanisms must check them in the right order.**
    #72 — the haystack's own rebuild-on-buildId-change logic was correct in isolation, and so
    was the query-level LRU; the bug was purely in which one ran first. Write the test for the
    ACTUAL sequence (refresh, then re-query something already cached), not just "does rebuilding
    work" and "does caching work" as two separate checks.
14. **A component's DECLARED props don't tell you whether `ref` actually forwards — mount it and
    check.** #77 — `TableRow` neither uses `forwardRef` nor destructures a `ref` parameter,
    which in earlier React would have silently dropped it; confirming React 19 actually forwards
    it here took one small jsdom test rather than trusting a changelog.
15. **If a test would exercise a browser capability jsdom does not implement, probe for that
    BEFORE writing the test, not after it passes.** #81 — a scroll-position assertion against
    jsdom's `scrollTop` would have been green regardless of whether the actual reset logic
    worked, since jsdom's scroll mechanics are inert. Extract the decision into something
    testable against a mock, the same move as #64's act()-ordering fix and #77's ref probe.
16. **A plausible CSS/flexbox explanation is still a guess until something actually measures it.**
    #101 — reasoning that `<main>`'s `flex-1` inside a `min-h-dvh` ancestor would give a
    percentage-height child a "genuine, definite height" sounded right and was wrong; a real
    screenshot came back 28,138px tall. Every other gate (typecheck, lint, 365 tests, the audit,
    a production build) stayed green through it, because none of them render a real layout. This
    is the whole reason `scripts/screenshot.mjs` exists now — not just for "does it look nice",
    but because layout claims are exactly the kind of thing that FEELS verified by reasoning
    alone and isn't.
17. **A container-level fix doesn't help if the element you actually blamed already has a fixed
    size.** #102 — `alignItems: "center"` on the header row was a correct diagnosis of the
    MECHANISM (flex breaks `vertical-align`) applied at the wrong LEVEL: stock `TableHead`'s own
    `h-10` makes every header cell exactly the row's height already, so the row has no slack left
    to redistribute. A screenshot glance after the fix looked plausible enough to report as done;
    only a precise measurement (top/bottom gap around the actual content, not the cell) caught
    that it was still 0px/20px, unchanged. When a fix doesn't fully land, check whether the thing
    you centered has room to move at all before concluding the mechanism was wrong.
18. **A caching pattern proven correct in one module does not mean it was applied everywhere it
    is needed.** #124 — `harvest.ts` already stats `meta.json` before trusting its memo, exactly
    to catch a file that changed since the last read; `state.ts`'s memo had no such check at
    all, because state usually only changes through THIS process's own `applyPatches`, which
    does update the memo directly. That reasoning is correct for the UI, and wrong for the CLI
    importer, `replay.ts --write`, and a second `next dev` — every write this project has a
    SEPARATE script for. All four gates (`typecheck`, `lint`, 500+ tests, `audit`, `build`) had
    stayed green through every earlier phase while this sat there, because none of them start a
    server, write from a second process, and check what the first process serves. Found only by
    doing the literal workflow the phase describes — start the server, then run the importer —
    rather than trusting that "the CLI writes the right bytes to disk" was the whole claim.
