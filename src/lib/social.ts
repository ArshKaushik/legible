/** Shapes emitted by scripts/import_social.py — a straight copy of
 *  social/_work/social-data.json, already clean at the source. */

export type SocialMeta = {
  as_of: string;
  n_ideas: number;
  n_repeat: number;
  n_weeks: number;
  posts_needed: number;
};

export type BookFacts = {
  n: number;
  newest: number;
  oldest: number;
  oreilly: number;
  chapters: number;
};

export type Pillar = {
  name: string;
  note: string;
};

export type Idea = {
  id: string;
  pillar: string;
  mins: number;
  repeat: boolean;
  platform: string[];
  title: string;
  source: string;
  closes: string;
  why: string;
  companies: string[];
  li: string;
  x: string;
  chars_li: number;
  chars_x: number;
  /** Present on a handful of ideas only — absent means no de-identification note applies. */
  deident?: boolean;
  template?: boolean;
  /** Set only on ideas synthesised from `state.myIdeas` by `mergeIdeas` — absent on every harvest idea. */
  mine?: boolean;
};

export type Book = {
  id: string;
  order: number;
  title: string;
  sub: string | null;
  author: string;
  year: number;
  pub: string;
  chapters: number;
  why: string;
  angle: string;
  look_for: string;
  years_old: number;
};

export type Week = {
  n: number;
  move: string;
  big: string;
  light: string;
  check: string;
};

export type SocialHarvest = {
  books: Book[];
  book_facts: BookFacts;
  meta: SocialMeta;
  /** 47 keys, mixed number/string/object values (measured) — narrow at the
   *  call site (e.g. `stats.ai_face_pct as number`) rather than here, since
   *  only one key (`ai_face_pct`, consumed by the book track) is used today. */
  stats: Record<string, unknown>;
  pillars: Record<string, Pillar>;
  ideas: Idea[];
  weeks: Week[];
};

/** One `myIdeas` map entry — the shape `patch.ts`'s `idea.add` reducer
 *  actually writes (`title`, `createdAt`, `order`, optional `why`/`li`). */
export type MyIdea = {
  title: string;
  createdAt: string;
  order: number;
  why?: string;
  li?: string;
};

/**
 * `IDEAS.concat(state.mine)` (`social.html:846`), typed. The five fields the
 * prototype's own `addIdea()` hardcoded for every manual add — `pillar`,
 * `mins`, `platform`, `source`, `companies` — are render-time constants here
 * too, for the same reason `MyIdeasSchema` never persists them
 * (`schema.ts:132–135`): they are identical for every hand-added idea, so
 * there is nothing per-idea to read back. Sorted by `order`, since a map has
 * no inherent iteration guarantee and `order` is the field that exists
 * specifically to fix that (`schema.ts:118–120`).
 */
export function mergeIdeas(harvestIdeas: Idea[], myIdeas: Record<string, MyIdea>): Idea[] {
  const mine = Object.entries(myIdeas)
    .sort(([, a], [, b]) => a.order - b.order)
    .map(
      ([id, idea]): Idea => ({
        id,
        pillar: "A",
        mins: 20,
        repeat: false,
        platform: ["linkedin", "x"],
        title: idea.title,
        source: "You",
        closes: "",
        why: idea.why ?? "",
        companies: [],
        li: idea.li ?? "",
        x: "",
        chars_li: (idea.li ?? "").length,
        chars_x: 0,
        mine: true,
      })
    );
  return harvestIdeas.concat(mine);
}
