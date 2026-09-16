import { parseAsBoolean, parseAsInteger, parseAsString, parseAsStringLiteral } from "nuqs";
import type { Idea } from "./social";

/**
 * Built from the live `pillars` keys rather than a hardcoded `A`-`E`, same
 * discipline as `buildFilterParsers` on the job board: a stale literal here
 * would reject a pillar the CURRENT harvest actually has.
 */
export function buildIdeaFilterParsers(pillarKeys: string[]) {
  return {
    q: parseAsString.withDefault(""),
    pillar: parseAsStringLiteral(pillarKeys).withDefault(""),
    plat: parseAsStringLiteral(["linkedin", "x"] as string[]).withDefault(""),
    // `0` is "no cap" — same falsy-as-unset convention `fresh`/`comp` use on
    // the job board, and the exact one the prototype's own `F.mins` used.
    mins: parseAsInteger.withDefault(0),
    repeat: parseAsBoolean.withDefault(false),
    hideDone: parseAsBoolean.withDefault(false),
  };
}

export type IdeaFilterParsers = ReturnType<typeof buildIdeaFilterParsers>;

export type IdeaFilters = {
  [K in keyof IdeaFilterParsers]: IdeaFilterParsers[K]["defaultValue"];
};

export function defaultIdeaFilters(parsers: IdeaFilterParsers): IdeaFilters {
  return Object.fromEntries(
    Object.entries(parsers).map(([k, p]) => [k, p.defaultValue])
  ) as IdeaFilters;
}

/**
 * Ported condition for condition from the prototype's `pass()`
 * (`social.html:853–864`), plus `posted` passed in rather than read off a
 * module-level `state` the way the prototype did — this runs client-side
 * against the store's live `posted` map, not a closed-over snapshot, so
 * `hideDone` reacts the moment something is marked posted.
 */
export function ideaPasses(
  idea: Idea,
  filters: IdeaFilters,
  isPosted: (id: string) => boolean
): boolean {
  if (filters.pillar && idea.pillar !== filters.pillar) return false;
  if (filters.plat && !idea.platform.includes(filters.plat)) return false;
  if (filters.mins && idea.mins > filters.mins) return false;
  if (filters.repeat && !idea.repeat) return false;
  if (filters.hideDone && isPosted(idea.id)) return false;
  if (filters.q) {
    const q = filters.q.toLowerCase();
    const haystack = `${idea.title} ${idea.why ?? ""} ${idea.li ?? ""}`.toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}
