@AGENTS.md

Before building or changing UI, read DESIGN.md.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:

- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- Before editing code, trace impact first: use `graphify path "<target>" "<dependent>"` (or `graphify query`) to find callers and dependents, so you know what the change affects.
- Don't open with grep/glob for navigation — reach for them only after query/path/explain come up short.

## Git

- Whenever the user asks to push to origin (e.g. "push origin", "push to origin", "commit and push"), FIRST update `README.md` to reflect what's being pushed (project structure, notable features, status) — then commit and push. Never push without bringing the README up to date in the same push.

## Build phases

The build plan is `initialBuildPlan/` — `BUDGET.md` indexes every phase with its model, effort
and estimate.

- **Finishing a phase or sub-phase means running the `phase-check` skill before starting the
  next one.** Do not ask whether to run it; it is the close of every phase, not a favour. The
  user should never have to ask "is everything working?"
- Every defect found goes in `initialBuildPlan/initial-build-plan-bug-report.md`, including your
  own mistakes and ones fixed within the same phase.
- **A bug deferred to a later phase is that phase's work.** Before building, read the bug
  report's Open table and fix anything this phase owns; after building, sweep it again. Audit
  check 30 fails the build if an item is still open while its owning phase is `✅` in
  `BUDGET.md`, so the plan cannot finish with known bugs outstanding.
- **The phase specs are drafts, not ground truth.** They have been wrong four times about data
  sitting on disk. Verify shapes against `database/harvest/`, the `analysis/*.html` prototypes,
  or the Python pipeline before implementing them, and cite the line number.
- Gates go in the commit message as exit codes: `typecheck 0 · lint 0 · test N/N · audit N/N`.
- **End every phase by running `pnpm run next` and quoting its model and effort to the user**,
  as two separate `/model` and `/effort` lines, each to be sent in its own message with nothing
  else in it. `/model` swallows the rest of the message as the model name, so combining them
  fails. The user should never need to open `BUDGET.md` to know how to run the next phase.
