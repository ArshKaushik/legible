/** Shapes emitted by scripts/extract_skill_analysis_data.py — `DATA` out of
 *  analysis/dashboard.html, plus the three computed fields that script adds
 *  (`meta.thresh`, `scatter.x`/`y`, `months.key`). Field types measured
 *  against the real extraction, not inferred from the prototype's usage. */

export type SkillAnalysisMeta = {
  generated: string;
  jd_files: number;
  jd_distinct: number;
  dup_pairs: number;
  hard_reqs: number;
  total_gap_mass: number;
  /** Embedded, never recomputed in JS — float accumulation gives 79.999%
   *  where the source says 80.0 (`dashboard.html:3533`'s own comment). */
  pareto_boundary_index: number;
  legibility_share: number;
  capability_share: number;
  /** The quadrant threshold, 2.5 (`dashboard.html:2769`). Carried so no view
   *  guesses it from a label. Added by the extraction script. */
  thresh: number;
};

/** `none` is a real third value — a capability with no gap on either axis. */
export type GapAxis = "legibility" | "capability" | "none";

export type ScatterPoint = {
  capability: string;
  group: string;
  /** The raw integer score, 0–4. */
  cap: number;
  leg: number;
  req: number;
  hard_pct: number;
  mass: number;
  axis: GapAxis;
  /** Deterministic collision-layout coordinates, precomputed by the
   *  extraction script running the prototype's own `scatterLayout()`. Equal
   *  to `cap`/`leg` for a point that shares its cell with nothing. Never
   *  re-derive these in a render callback — that is the whole point. */
  x: number;
  y: number;
};

export type ParetoRow = {
  capability: string;
  mass: number;
  /** Percent of `meta.total_gap_mass`, so bars and the cumulative line share one 0–100 axis. */
  share: number;
  cum: number;
  axis: Exclude<GapAxis, "none">;
};

export type QueueRow = {
  n: number;
  /** `M1`…`M6` — the same ids `state.moves` keys on. */
  id: string;
  move: string;
  type: string;
  lo: number;
  hi: number;
  deadline: string;
  unlocks: string;
  cum_lo: number;
  cum_hi: number;
};

export type FreqRow = {
  capability: string;
  group: string;
  hard: number;
  raw: number;
  hard_pct: number;
  raw_pct: number;
};

export type ClusterRow = { key: string; n: number };

export type JdRow = {
  company: string;
  role: string;
  archetype: string;
  seniority: string;
  title_seniority: string;
  stage: string;
  domain: string;
  code: string;
  ai_product: string;
  ai_tool: string;
  sponsor: string;
  live: string;
  yoe: number | null;
  comp_low: number | null;
  comp_high: number | null;
  tier: number;
  url: string;
};

export type ChannelRow = {
  route: string;
  desirability: string;
  prob: string;
  share: number;
  window: string;
  gives_up: string;
};

export type MonthRow = {
  /** The display label, abbreviated: `Sep 2026`. */
  m: string;
  items: string[];
  check: string;
  /** `2026-09` — the only form `ChecksSchema` accepts. Added by the
   *  extraction script so `check.set` can never be handed a display label. */
  key: string;
};

export type KillRow = { item: string; why: string };

export type SkillAnalysis = {
  meta: SkillAnalysisMeta;
  scatter: ScatterPoint[];
  pareto: ParetoRow[];
  queue: QueueRow[];
  freq: FreqRow[];
  clusters: ClusterRow[];
  jds: JdRow[];
  channels: ChannelRow[];
  months: MonthRow[];
  kills: KillRow[];
};

/* ─ content/skill-analysis/ ─────────────────────────────────────────────── */

/** One of the six moves — `html` is a finished fragment (prose plus an inline
 *  table), rendered as-is rather than re-parsed. */
export type Move = { id: string; title: string; html: string };

/**
 * One `<h4>` block of the elicitation record.
 *
 * Every optional field is `null` wherever the source does not state it, and
 * the source states them far less uniformly than a Q&A schema would suggest:
 * of 13 blocks, 10 carry a question id, 2 a capability with its demand
 * percentage and self-score, 8 a score line, and 4 a verbatim answer. Nothing
 * here is inferred to fill a column.
 */
export type ElicitationBlock = {
  /** Tags stripped — for labels, metadata parsing and accessible names. */
  heading: string;
  /** The heading's own markup, which 2 of 13 need (`… <strong>2 → 3</strong>`). */
  headingHtml: string;
  html: string;
  questionId: string | null;
  capability: string | null;
  demandPct: number | null;
  selfScore: number | null;
  score: string | null;
  hasVerbatimAnswer: boolean;
};

export type ElicitationSection = {
  heading: string;
  /** Prose between the section heading and its first block, if any. */
  lead: string;
  blocks: ElicitationBlock[];
};

export type Elicitation = {
  preamble: string;
  sections: ElicitationSection[];
};

/** `figMoved`'s four rows, lifted out of the function body it was trapped in. */
export type MovedScore = { capability: string; was: number; now: number; why: string };

/**
 * The prototype's own read-time estimate: words / 220, floored at 1
 * (`dashboard.html`'s `readMins`, lines 4297–4306). Verified to reproduce
 * every one of its nine figures exactly.
 *
 * Lives here, not in `@/server/skill-analysis`, because it is pure — that
 * module carries `import "server-only"`, which would make this untestable
 * under vitest and unusable from a client component, for a function that
 * needs neither privilege. Same reasoning `patch.ts` is pure and separate
 * from the rest of `db/`.
 *
 * Tags are stripped with a regex rather than a DOM: the result is rounded to
 * whole minutes, so no plausible difference between the two can survive the
 * rounding.
 */
export function readMinutes(...html: string[]): number {
  const words = html
    .join(" ")
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}
