import type { SkillAnalysis } from "./skill-analysis";

/**
 * The prototype's own `VIEWS` array (`dashboard.html:4433–4459`), ported
 * verbatim — ids, labels, group order, count sources and the prose fields
 * each view appends.
 *
 * The LABELS are not the slugs, and three of them differ in ways worth
 * keeping: `gaps` is labelled **Diagnosis**, `plan` is **Calendar**, `score`
 * is **Scorecard**, `elicit` is **Elicitation**. Those are the authored
 * product words; the slugs stay as the ids so a route reads like its data.
 *
 * The source keeps TWO separate facts about prose, and so does this table,
 * because conflating them changes what the nav displays:
 *
 *   - what a view RENDERS — the `withProse(fn, [...])` wrappers AND the
 *     direct `proseBlock('…')` calls inside individual view functions. Two
 *     fragments reach a view only the second way: `artifacts` inside
 *     `viewMoves` (`dashboard.html:4344`) and `corrections` inside
 *     `viewMethod` (`:4403`).
 *   - what the nav's READ-TIME counts — the `mins:` declarations, which
 *     those two are deliberately absent from. That is why the prototype's
 *     nav shows a count of 6 beside Moves and nothing beside Method,
 *     despite both rendering prose.
 *
 * A read-time takes precedence over a count where both exist, exactly as
 * `buildNav` does (`dashboard.html:4475–4476`) — which is why 8 of 13 views
 * show minutes and only 2 show a number.
 */
export type SkillAnalysisView = {
  group: SkillGroup;
  slug: string;
  label: string;
  /** Which harvest array's length to show as a count, when there is no read-time. */
  count?: keyof SkillAnalysis | "moves";
  /** Every `content/skill-analysis/*.html` fragment this view renders, in order. */
  prose?: string[];
  /**
   * The subset of `prose` the nav's read-time counts — the prototype's own
   * `mins:` declaration. Omitted where the prototype omits it, which makes
   * the nav fall back to `count`.
   */
  readTime?: string[];
  /**
   * `elicit` alone reads the PARSED record (`elicitation.json`), not an
   * `.html` fragment — there is no `elicitation.html`, because that field is
   * the one CONTENT string this port breaks into rows instead of rendering
   * whole. Its read-time therefore comes from the parsed blocks, so it gets
   * a flag rather than a `prose` entry that would name a file that does not
   * exist.
   */
  fromElicitation?: true;
};

const GAP_PROSE = ["gap-method", "pareto-verdict", "type-a", "type-b", "type-c"];
const SCORE_PROSE = [
  "scorecard-method",
  "scorecard-moved",
  "unrealised",
  "liability",
  "caveat",
];
const MARKET_PROSE = ["corpus-patterns", "corpus-evolution", "corpus-2027"];

export const SKILL_ANALYSIS_VIEWS: SkillAnalysisView[] = [
  { group: "Action", slug: "now", label: "Now" },
  { group: "Action", slug: "queue", label: "Queue", count: "queue" },
  // Renders `artifacts`, but the prototype leaves it out of the read-time,
  // so the nav shows the move count instead.
  { group: "Action", slug: "moves", label: "Moves", count: "moves", prose: ["artifacts"] },
  {
    group: "Analysis",
    slug: "findings",
    label: "Findings",
    prose: ["findings"],
    readTime: ["findings"],
  },
  {
    group: "Analysis",
    slug: "gaps",
    label: "Diagnosis",
    count: "pareto",
    prose: GAP_PROSE,
    readTime: GAP_PROSE,
  },
  {
    group: "Analysis",
    slug: "channels",
    label: "Channels",
    count: "channels",
    prose: ["channels-prose", "lane"],
    readTime: ["channels-prose", "lane"],
  },
  {
    group: "Analysis",
    slug: "plan",
    label: "Calendar",
    count: "months",
    prose: ["calendar"],
    readTime: ["calendar"],
  },
  {
    group: "Reference",
    slug: "score",
    label: "Scorecard",
    count: "scatter",
    prose: SCORE_PROSE,
    readTime: SCORE_PROSE,
  },
  { group: "Reference", slug: "elicit", label: "Elicitation", fromElicitation: true },
  {
    group: "Reference",
    slug: "corpus",
    label: "Corpus",
    count: "jds",
    prose: ["corpus-map"],
    readTime: ["corpus-map"],
  },
  {
    group: "Reference",
    slug: "market",
    label: "Market",
    count: "freq",
    prose: MARKET_PROSE,
    readTime: MARKET_PROSE,
  },
  // `cuts` renders `killlist` but declares no `mins:` in the source, so the
  // nav shows the kill count — not a read-time.
  { group: "Reference", slug: "cuts", label: "Cuts", count: "kills", prose: ["killlist"] },
  // Renders `corrections`, again without a read-time, and has no count
  // either — so its nav row is a bare label, as in the prototype.
  { group: "Reference", slug: "method", label: "Method", prose: ["corrections"] },
];

/**
 * The three groups, each its own entry in the main sidebar under Skill
 * (2026-11-26). The prototype called the first two "Work" and "Read once";
 * the user renamed them Action and Analysis when the secondary sidebar
 * became tabs, so the sidebar item and the tab group share one word.
 */
export const SKILL_ANALYSIS_GROUPS = ["Action", "Analysis", "Reference"] as const;
export type SkillGroup = (typeof SKILL_ANALYSIS_GROUPS)[number];

/** The views in one group, in order. */
export function viewsIn(group: SkillGroup): SkillAnalysisView[] {
  return SKILL_ANALYSIS_VIEWS.filter((v) => v.group === group);
}

/** The group a skill-analysis path belongs to, or null outside the section. */
export function groupOfPath(pathname: string): SkillGroup | null {
  const slug = pathname.match(/^\/skill-analysis\/([^/]+)/)?.[1];
  return SKILL_ANALYSIS_VIEWS.find((v) => v.slug === slug)?.group ?? null;
}

/** What the nav renders to the right of a label: a read-time, a count, or nothing. */
export type ViewBadge = { kind: "mins" | "count"; value: number };
