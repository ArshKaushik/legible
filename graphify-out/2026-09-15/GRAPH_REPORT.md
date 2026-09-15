# Graph Report - legible  (2026-09-15)

## Corpus Check
- 47 files · ~12,554 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 355 nodes · 402 edges · 31 communities (23 shown, 8 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 11 edges (avg confidence: 0.81)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `caeb53f0`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- [[_COMMUNITY_Harvest Data Layer|Harvest Data Layer]]
- [[_COMMUNITY_Command And Dialog Primitives|Command And Dialog Primitives]]
- [[_COMMUNITY_Status Chips And Contrast|Status Chips And Contrast]]
- [[_COMMUNITY_Dev Dependencies|Dev Dependencies]]
- [[_COMMUNITY_shadcn Configuration|shadcn Configuration]]
- [[_COMMUNITY_TypeScript Compiler Config|TypeScript Compiler Config]]
- [[_COMMUNITY_App Shell And Nav|App Shell And Nav]]
- [[_COMMUNITY_Scaffold Docs And Brand Assets|Scaffold Docs And Brand Assets]]
- [[_COMMUNITY_Runtime Dependencies|Runtime Dependencies]]
- [[_COMMUNITY_Chart Primitives|Chart Primitives]]
- [[_COMMUNITY_Harvest Import Script|Harvest Import Script]]
- [[_COMMUNITY_Sheet Primitive|Sheet Primitive]]
- [[_COMMUNITY_Alert Primitive|Alert Primitive]]
- [[_COMMUNITY_Tabs Primitive|Tabs Primitive]]
- [[_COMMUNITY_Badge Primitive|Badge Primitive]]
- [[_COMMUNITY_ESLint Config|ESLint Config]]
- [[_COMMUNITY_Next Config|Next Config]]
- [[_COMMUNITY_PostCSS Config|PostCSS Config]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `scripts` - 9 edges
3. `main()` - 7 edges
4. `tailwind` - 6 edges
5. `aliases` - 6 edges
6. `Button()` - 5 edges
7. `getMeta` - 5 edges
8. `nextjs-agent-rules Instruction Block` - 5 edges
9. `Next.js App Router Project (legible)` - 5 edges
10. `contrast()` - 4 edges

## Surprising Connections (you probably didn't know these)
- `globe.svg — Globe / Web Icon` --conceptually_related_to--> `Development Server (npm/yarn/pnpm/bun dev on :3000)`  [AMBIGUOUS]
  public/globe.svg → README.md
- `create-next-app Bootstrap` --conceptually_related_to--> `next.svg — Next.js Wordmark`  [INFERRED]
  README.md → public/next.svg
- `vercel.svg — Vercel Triangle Mark` --conceptually_related_to--> `Deploy on Vercel Platform`  [INFERRED]
  public/vercel.svg → README.md
- `nextjs-agent-rules Instruction Block` --conceptually_related_to--> `Next.js App Router Project (legible)`  [INFERRED]
  AGENTS.md → README.md
- `CLAUDE.md @AGENTS.md Delegation` --references--> `nextjs-agent-rules Instruction Block`  [EXTRACTED]
  CLAUDE.md → AGENTS.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Agent Instruction Chain: CLAUDE.md to version-pinned Next.js docs** — claude_agents_import, agents_nextjs_agent_rules, agents_breaking_changes_warning, agents_nextjs_bundled_docs, agents_generate_agent_files [EXTRACTED 1.00]
- **create-next-app Default Scaffold Artifacts** — readme_nextjs_project, readme_create_next_app, readme_next_font_geist, public_next_logo, public_vercel_logo [INFERRED 0.85]
- **16x16 Monochrome #666 UI Icon Set** — public_file_icon, public_globe_icon, public_window_icon [INFERRED 0.85]

## Communities (31 total, 8 thin omitted)

### Community 0 - "Harvest Data Layer"
Cohesion: 0.09
Nodes (29): Company, Facets, Fit, Founder, Funded, JobRow, Meta, NewGrad (+21 more)

### Community 1 - "Command And Dialog Primitives"
Cohesion: 0.06
Nodes (14): Button(), buttonVariants, Dialog(), DialogContent(), DialogDescription(), DialogHeader(), DialogTitle(), InputGroup() (+6 more)

### Community 2 - "Status Chips And Contrast"
Cohesion: 0.08
Nodes (26): frictionTag, liveTag, priorityChip, statusChip, StatusChipVariants, channel(), contrast(), ContrastVerdict (+18 more)

### Community 3 - "Dev Dependencies"
Cohesion: 0.08
Nodes (23): devDependencies, babel-plugin-react-compiler, eslint, eslint-config-next, tailwindcss, @tailwindcss/postcss, @types/node, @types/react (+15 more)

### Community 4 - "shadcn Configuration"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 5 - "TypeScript Compiler Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 6 - "App Shell And Nav"
Cohesion: 0.14
Nodes (9): metadata, viewport, NAV, NavCounts, NavGroup, NavItem, Rail(), Toaster() (+1 more)

### Community 7 - "Scaffold Docs And Brand Assets"
Cohesion: 0.15
Nodes (16): Next.js Diverges From Model Training Data, generate-agent-files.js (Next.js agent-file generator), nextjs-agent-rules Instruction Block, Bundled Next.js Docs (node_modules/next/dist/docs), CLAUDE.md @AGENTS.md Delegation, file.svg — Document Sheet Icon, globe.svg — Globe / Web Icon, next.svg — Next.js Wordmark (+8 more)

### Community 9 - "Runtime Dependencies"
Cohesion: 0.13
Nodes (15): dependencies, class-variance-authority, cmdk, cn, lucide-react, next, next-themes, radix-ui (+7 more)

### Community 10 - "Chart Primitives"
Cohesion: 0.18
Nodes (11): ChartConfig, ChartContainer(), ChartContext, ChartContextProps, ChartLegendContent(), ChartTooltipContent(), INITIAL_DIMENSION, THEMES (+3 more)

### Community 11 - "Harvest Import Script"
Cohesion: 0.23
Nodes (12): atomic_write(), die(), legacy_key(), main(), norm_posted(), norm_workplace(), companies[] carries BOTH `team` (number, 102 rows) and `team_size`     (string,, Reproduces analysis/jobs.html:1065 exactly, so the migration can map     old loc (+4 more)

### Community 13 - "Sheet Primitive"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

## Ambiguous Edges - Review These
- `Development Server (npm/yarn/pnpm/bun dev on :3000)` → `globe.svg — Globe / Web Icon`  [AMBIGUOUS]
  public/globe.svg · relation: conceptually_related_to

## Knowledge Gaps
- **117 isolated node(s):** `$schema`, `style`, `rsc`, `tsx`, `config` (+112 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Development Server (npm/yarn/pnpm/bun dev on :3000)` and `globe.svg — Globe / Web Icon`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `dependencies` connect `Runtime Dependencies` to `Dev Dependencies`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **What connects `$schema`, `style`, `rsc` to the rest of the system?**
  _122 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Harvest Data Layer` be split into smaller, more focused modules?**
  _Cohesion score 0.0855614973262032 - nodes in this community are weakly interconnected._
- **Should `Command And Dialog Primitives` be split into smaller, more focused modules?**
  _Cohesion score 0.05585106382978723 - nodes in this community are weakly interconnected._
- **Should `Status Chips And Contrast` be split into smaller, more focused modules?**
  _Cohesion score 0.07777777777777778 - nodes in this community are weakly interconnected._
- **Should `Dev Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.08333333333333333 - nodes in this community are weakly interconnected._