# Graph Report - legible  (2026-09-15)

## Corpus Check
- 106 files · ~28,642 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 673 nodes · 760 edges · 45 communities (38 shown, 7 thin omitted)
- Extraction: 98% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 11 edges (avg confidence: 0.81)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `b231789d`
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
- [[_COMMUNITY_Table Primitive|Table Primitive]]
- [[_COMMUNITY_Alert Primitive|Alert Primitive]]
- [[_COMMUNITY_Tabs Primitive|Tabs Primitive]]
- [[_COMMUNITY_Badge Primitive|Badge Primitive]]
- [[_COMMUNITY_ESLint Config|ESLint Config]]
- [[_COMMUNITY_Next Config|Next Config]]
- [[_COMMUNITY_PostCSS Config|PostCSS Config]]
- [[_COMMUNITY_Community 29|Community 29]]
- [[_COMMUNITY_Community 30|Community 30]]
- [[_COMMUNITY_Community 31|Community 31]]
- [[_COMMUNITY_Community 32|Community 32]]
- [[_COMMUNITY_Community 33|Community 33]]
- [[_COMMUNITY_Community 34|Community 34]]
- [[_COMMUNITY_Community 35|Community 35]]
- [[_COMMUNITY_Community 36|Community 36]]
- [[_COMMUNITY_Community 37|Community 37]]
- [[_COMMUNITY_Community 38|Community 38]]
- [[_COMMUNITY_Community 39|Community 39]]
- [[_COMMUNITY_Community 40|Community 40]]
- [[_COMMUNITY_Community 41|Community 41]]
- [[_COMMUNITY_Community 42|Community 42]]
- [[_COMMUNITY_Community 43|Community 43]]
- [[_COMMUNITY_Community 44|Community 44]]

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `scripts` - 9 edges
3. `Button()` - 8 edges
4. `Budget — every phase and sub-phase at a glance` - 8 edges
5. `main()` - 7 edges
6. `Badge()` - 7 edges
7. `getMeta` - 7 edges
8. `Phase 1 — The data layer` - 7 edges
9. `Phase 3b — Cell renderers` - 7 edges
10. `tailwind` - 6 edges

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

## Communities (45 total, 7 thin omitted)

### Community 0 - "Harvest Data Layer"
Cohesion: 0.07
Nodes (34): PageHeader(), FundedPage(), metadata, JobsPage(), metadata, Company, Facets, Fit (+26 more)

### Community 1 - "Command And Dialog Primitives"
Cohesion: 0.06
Nodes (14): Button(), buttonVariants, Dialog(), DialogContent(), DialogDescription(), DialogHeader(), DialogTitle(), InputGroup() (+6 more)

### Community 2 - "Status Chips And Contrast"
Cohesion: 0.08
Nodes (29): Pri, PriorityCell, BadgeVariant, STATUS_STYLE, StatusBadge(), StatusStyle, channel(), contrast() (+21 more)

### Community 3 - "Dev Dependencies"
Cohesion: 0.05
Nodes (35): Goal, Module map, Phase 1 — The data layer, Risks, Sub-phases, The three rules that make this work, Why the split lands where it does, Build (+27 more)

### Community 4 - "shadcn Configuration"
Cohesion: 0.09
Nodes (21): aliases, components, hooks, lib, ui, utils, iconLibrary, menuAccent (+13 more)

### Community 5 - "TypeScript Compiler Config"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 6 - "App Shell And Nav"
Cohesion: 0.09
Nodes (16): geistMono, geistSans, metadata, viewport, NAV, NavCounts, NavGroup, NavItem (+8 more)

### Community 7 - "Scaffold Docs And Brand Assets"
Cohesion: 0.15
Nodes (16): Next.js Diverges From Model Training Data, generate-agent-files.js (Next.js agent-file generator), nextjs-agent-rules Instruction Block, Bundled Next.js Docs (node_modules/next/dist/docs), CLAUDE.md @AGENTS.md Delegation, file.svg — Document Sheet Icon, globe.svg — Globe / Web Icon, next.svg — Next.js Wordmark (+8 more)

### Community 9 - "Runtime Dependencies"
Cohesion: 0.05
Nodes (39): dependencies, @base-ui/react, class-variance-authority, cmdk, cn, lucide-react, next, next-themes (+31 more)

### Community 10 - "Chart Primitives"
Cohesion: 0.18
Nodes (11): ChartConfig, ChartContainer(), ChartContext, ChartContextProps, ChartLegendContent(), ChartTooltipContent(), INITIAL_DIMENSION, THEMES (+3 more)

### Community 11 - "Harvest Import Script"
Cohesion: 0.23
Nodes (12): atomic_write(), die(), legacy_key(), main(), norm_posted(), norm_workplace(), companies[] carries BOTH `team` (number, 102 rows) and `team_size`     (string,, Reproduces analysis/jobs.html:1065 exactly, so the migration can map     old loc (+4 more)

### Community 13 - "Sheet Primitive"
Cohesion: 0.50
Nodes (3): Deploy on Vercel, Getting Started, Learn More

### Community 14 - "Table Primitive"
Cohesion: 0.07
Nodes (24): Decisions already made, Goal, Phase 3 — The table, plain, Sub-phases, Why it can run before phase 1, Build, Done means, Goal (+16 more)

### Community 19 - "Badge Primitive"
Cohesion: 0.26
Nodes (9): ComingSoon(), metadata, Empty(), EmptyContent(), EmptyDescription(), EmptyHeader(), EmptyMedia(), emptyMediaVariants (+1 more)

### Community 31 - "Community 31"
Cohesion: 0.09
Nodes (19): Already in place, Goal, Phase 10 — Migration, Sub-phases, The problem this has to solve honestly, Build, Done means, Phase 10a — Export and import, dry run (+11 more)

### Community 32 - "Community 32"
Cohesion: 0.09
Nodes (18): Goal, Phase 5 — Filters and URL state, Sub-phases, Two filters that do not exist today, Why nuqs, Build, Done means, Phase 5a — Parsers and the predicate (+10 more)

### Community 33 - "Community 33"
Cohesion: 0.09
Nodes (18): Goal, Phase 8 — The detail panel, Sub-phases, Why on demand, Build, Done means, Phase 8a — Route and Sheet shell, Verify (+10 more)

### Community 34 - "Community 34"
Cohesion: 0.10
Nodes (17): Goal, Phase 9 — Status, server-side, Sub-phases, The performance rule that shapes all three, What this finally fixes, Build, Done means, Phase 9a — Action and provider (+9 more)

### Community 35 - "Community 35"
Cohesion: 0.11
Nodes (15): Goal, Phase 11 — Keyboard and responsive, Sub-phases, Two gaps being closed, Build, Done means, Phase 11a — Keyboard navigation, The virtualisation-specific trap (+7 more)

### Community 36 - "Community 36"
Cohesion: 0.11
Nodes (15): Goal, Phase 4 — Sorting, Sub-phases, The history worth knowing, Why TanStack's built-in, not custom state, Build, Done means, Phase 4a — Sort state and the adapter (+7 more)

### Community 37 - "Community 37"
Cohesion: 0.12
Nodes (14): Goal, Phase 7 — Virtualisation, Sub-phases, The arithmetic, Build, Costs to accept, stated, Do not use `ScrollArea`, Done means (+6 more)

### Community 38 - "Community 38"
Cohesion: 0.12
Nodes (13): Goal, Phase 13 — Design audit, Sub-phases, Why now, Build, Done means, Phase 13a — Mechanical checks, Verify (+5 more)

### Community 39 - "Community 39"
Cohesion: 0.12
Nodes (13): Goal, Phase 6 — Search, Sub-phases, The measured basis, The shape, Build, Done means, Phase 6a — Server haystack and the bitset route (+5 more)

### Community 40 - "Community 40"
Cohesion: 0.13
Nodes (12): Goal, Phase 12 — The fit histogram, Rules inherited from phase 0, Sub-phases, Build, Done means, Phase 12a — The histogram, Verify (+4 more)

### Community 41 - "Community 41"
Cohesion: 0.33
Nodes (5): Phase 0 — Scaffold, design system, and the seven routes, The correction, and why it matters later, Three bugs found here that will recur, What phase 0 deliberately did NOT do, What was built

### Community 42 - "Community 42"
Cohesion: 0.13
Nodes (13): Beyond the job board, Budget — every phase and sub-phase at a glance, Split by model, The principle behind the model column, The table, Three ways to spend it, What breaks these numbers, Where to put the cheap wins (+5 more)

### Community 43 - "Community 43"
Cohesion: 0.50
Nodes (3): Phase 2 — Static views, What shipped, Why this folder still exists

### Community 44 - "Community 44"
Cohesion: 0.24
Nodes (9): CompaniesPage(), metadata, getCompanies, Table(), TableBody(), TableCell(), TableHead(), TableHeader() (+1 more)

## Ambiguous Edges - Review These
- `Development Server (npm/yarn/pnpm/bun dev on :3000)` → `globe.svg — Globe / Web Icon`  [AMBIGUOUS]
  public/globe.svg · relation: conceptually_related_to

## Knowledge Gaps
- **312 isolated node(s):** `$schema`, `style`, `rsc`, `tsx`, `config` (+307 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Development Server (npm/yarn/pnpm/bun dev on :3000)` and `globe.svg — Globe / Web Icon`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `Button()` connect `Command And Dialog Primitives` to `Status Chips And Contrast`, `Badge Primitive`, `App Shell And Nav`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Why does `Badge()` connect `Status Chips And Contrast` to `Harvest Data Layer`, `Community 44`?**
  _High betweenness centrality (0.005) - this node is a cross-community bridge._
- **What connects `$schema`, `style`, `rsc` to the rest of the system?**
  _317 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Harvest Data Layer` be split into smaller, more focused modules?**
  _Cohesion score 0.07293868921775898 - nodes in this community are weakly interconnected._
- **Should `Command And Dialog Primitives` be split into smaller, more focused modules?**
  _Cohesion score 0.05585106382978723 - nodes in this community are weakly interconnected._
- **Should `Status Chips And Contrast` be split into smaller, more focused modules?**
  _Cohesion score 0.0782051282051282 - nodes in this community are weakly interconnected._