import type { Elicitation, ElicitationBlock } from "./skill-analysis";

/**
 * Pure helpers for the elicitation record — the one CONTENT field 15a broke
 * into structure instead of rendering whole.
 *
 * The record is deliberately ragged: of 13 blocks, 10 carry a `questionId`,
 * 8 a `score`, 4 a verbatim answer and only 2 a capability with a demand
 * percentage. So every consumer needs a stable way to address a block that
 * does NOT assume it has an id, which is what `blockAnchor` is for.
 */

/** `"Q1b / Q2b"` -> `"q1b-q2b"`. Deterministic, so a server render and a
 *  client hydration produce the same `id` and the same `href`. */
export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export type AnchoredBlock = ElicitationBlock & {
  /** Unique within the whole record, so it can be an `id` and a link target. */
  anchor: string;
  /** The heading of the section this block belongs to. */
  section: string;
  /** 1-based position across the whole record, not within its section. */
  n: number;
};

/**
 * Every block in document order, each with a unique anchor.
 *
 * The anchor prefers `questionId` because that is what the document itself
 * calls the block ("Q3", "Q1 revisited"), and falls back to the heading for
 * the three narrative blocks that have no id. Collisions get a numeric
 * suffix rather than silently overwriting each other — two blocks with the
 * same slug would otherwise make one of them unreachable, and `Q1b / Q2b`
 * versus `Q1b answered` is close enough to make that a real risk as the
 * record grows.
 */
export function anchoredBlocks(e: Elicitation): AnchoredBlock[] {
  const seen = new Map<string, number>();
  const out: AnchoredBlock[] = [];
  let n = 0;
  for (const section of e.sections) {
    for (const block of section.blocks) {
      n++;
      const base = slugify(block.questionId ?? block.heading) || `block-${n}`;
      const hits = seen.get(base) ?? 0;
      seen.set(base, hits + 1);
      out.push({
        ...block,
        anchor: hits === 0 ? base : `${base}-${hits + 1}`,
        section: section.heading,
        n,
      });
    }
  }
  return out;
}

export type ElicitationStats = {
  sections: number;
  blocks: number;
  withQuestionId: number;
  withCapability: number;
  withScore: number;
  withVerbatimAnswer: number;
};

/**
 * What the record actually carries. Exists because the phase spec's first
 * description of this data assumed every block had a capability, a demand
 * percentage and a score badge — measured, that is 2 of 13 — and a count is
 * the cheapest way to keep a card design honest about how ragged its input
 * is.
 */
export function elicitationStats(e: Elicitation): ElicitationStats {
  const blocks = anchoredBlocks(e);
  return {
    sections: e.sections.length,
    blocks: blocks.length,
    withQuestionId: blocks.filter((b) => b.questionId != null).length,
    withCapability: blocks.filter((b) => b.capability != null).length,
    withScore: blocks.filter((b) => b.score != null).length,
    withVerbatimAnswer: blocks.filter((b) => b.hasVerbatimAnswer).length,
  };
}
