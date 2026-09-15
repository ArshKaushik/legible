@AGENTS.md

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
