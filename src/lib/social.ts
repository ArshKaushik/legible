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
