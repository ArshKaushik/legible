// `nuqs/server`, not `nuqs`: the same parser objects, but importable from a
// Server Component too. Under the react-server condition the bare `nuqs`
// entry has no parsers, so Home's `buildOverview` crashed with
// "parseAsString.withDefault is not a function" (bug #198).
import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from "nuqs/server";
import { archetypeLabel } from "./archetypes";
import { filterOptionLabel } from "./labels";
import { hasBit } from "./bitset";
import type { Facets, JobRow } from "./job";
import { statusIsOpen, type JobStatus } from "./statuses";

/**
 * `filterParsers` is the single source of defaults — every other filter
 * concept in the app (`DEFAULT_FILTERS`, the reset button, the initial
 * server render) reads off it rather than restating a value, for the same
 * reason 4a derived `DESC_FIRST` from the column defs instead of writing a
 * second literal: a duplicated default is one that can silently drift from
 * the one actually in effect.
 *
 * `parseAsStringLiteral` validates against the real facet arrays, so a
 * stale or hand-edited URL (`?fam=deleted-family`) degrades to the default
 * rather than silently producing zero rows — the same principle as
 * `sort.ts`'s `parseSortParam` dropping unknown columns instead of failing
 * the whole parameter.
 *
 * Built from `Facets` (loaded at the call site — see `buildFilterParsers`
 * below) rather than imported as a constant, because facets come from the
 * harvest and must not be baked in at module-eval time: a stale set here
 * would mean a value the CURRENT harvest actually has gets rejected as
 * invalid.
 */
/** The Posting filter's "any posting" value; see its parser. */
export const POSTING_ALL = "all";

export function buildFilterParsers(facets: Facets) {
  return {
    q: parseAsString.withDefault(""),
    fam: parseAsStringLiteral(facets.fam ?? []).withDefault(""),
    arch: parseAsStringLiteral(facets.arch ?? []).withDefault(""),
    sen: parseAsStringLiteral(facets.sen ?? []).withDefault(""),
    plat: parseAsStringLiteral(facets.plat ?? []).withDefault(""),
    fric: parseAsStringLiteral(facets.fric ?? []).withDefault(""),
    kind: parseAsStringLiteral(facets.kind ?? []).withDefault(""),
    spons: parseAsStringLiteral(facets.spons ?? []).withDefault(""),
    // `ai` and `wp` have no precomputed facet — `ai` is a two-value JobRow
    // field the importer never aggregates, and `wp` (workplace) is the
    // filter bug #9 flagged as missing entirely from the prototype. Both are
    // small closed vocabularies, so a literal array is the right tool, same
    // as the spec's own `wp` line.
    ai: parseAsStringLiteral(["yes", "no"] as string[]).withDefault(""),
    wp: parseAsStringLiteral(["remote", "hybrid", "onsite"] as string[]).withDefault(""),
    // Non-empty defaults, and both meaningful:
    // "all" is the explicit "any posting" value. "" cannot be it: Live is
    // the default, so `?live=` failed to parse and fell back to Live, and
    // "Any" silently undid itself on reload (2026-11-26).
    live: parseAsStringLiteral([...(facets.live ?? []), POSTING_ALL]).withDefault("live"),
    fit: parseAsInteger.withDefault(60),
    // `fresh` and `comp` both use 0 as "no filter", matching the prototype's
    // own falsy check (`if (F.fresh)`, `if (F.comp && ...)`) — 0 is exactly
    // as falsy as `fresh`'s original default of `""`. This does mean a
    // literal `fresh: 0` from the UI cannot express "posted today only"
    // distinctly from "no cap"; the prototype had the same collision.
    fresh: parseAsInteger.withDefault(0),
    comp: parseAsInteger.withDefault(0),
    hideDone: parseAsBoolean.withDefault(false),
  };
}

export type FilterParsers = ReturnType<typeof buildFilterParsers>;

/** The plain values `filterParsers` resolves to when nothing is in the URL. */
export type Filters = {
  [K in keyof FilterParsers]: FilterParsers[K]["defaultValue"];
};

/** Read straight off the parsers — see the module doc for why. */
export function defaultFilters(parsers: FilterParsers): Filters {
  return Object.fromEntries(
    Object.entries(parsers).map(([k, p]) => [k, p.defaultValue])
  ) as Filters;
}

/* ─ the predicate ───────────────────────────────────────────────────────── */

/** The row shape `rowPasses` needs: a harvest row plus the status phase 9 adds. */
export type FilterableJob = JobRow & { status?: JobStatus | null };

/**
 * One conjunctive predicate over 13 filters, not 14 `columnFilters`.
 *
 * Ported directly from the prototype's `pass()` (`jobs.html:1164-1183`),
 * condition for condition, plus the one filter it never had (`wp`) and the
 * one it computed inline (`q`, now against a precomputed haystack via
 * `bits` instead of re-lowercasing four fields per row per keystroke).
 *
 * `bits`, not `desc`: the free-text match happens server-side against the
 * full corpus including descriptions (phase 6), and comes back as a bitset
 * over row INDEX. `null` means "no active search" — every row passes that
 * clause — which is different from an active search that happens to match
 * zero rows.
 */
export function rowPasses(
  row: FilterableJob,
  index: number,
  filters: Filters,
  bits: Uint8Array | null
): boolean {
  if (filters.live && filters.live !== POSTING_ALL && row.live !== filters.live) return false;
  if (filters.fam && row.fam !== filters.fam) return false;
  if (filters.arch && row.arch !== filters.arch) return false;
  if (filters.sen && row.sen !== filters.sen) return false;
  if (filters.plat && row.plat !== filters.plat) return false;
  if (filters.fric && row.fric !== filters.fric) return false;
  if (filters.kind && row.kind !== filters.kind) return false;
  if (filters.spons && row.spons !== filters.spons) return false;
  if (filters.ai && row.ai !== filters.ai) return false;
  // The filter bug #9 fix: the prototype computed `remote` wrong on 15 rows
  // and evaluated no `wp` control at all. `workplace` is the importer's own
  // normalised field (12 raw spellings -> 4 values), so this is a plain
  // equality check, same shape as every other categorical filter above.
  if (filters.wp && row.workplace !== filters.wp) return false;
  if (row.fit < filters.fit) return false;
  // The `row.lo &&` guard mirrors the prototype's `!(j.lo && j.lo >= F.comp)`
  // exactly, but is provably redundant: `null >= X` and `undefined >= X` both
  // coerce to `false` in JS for any positive X, so `row.lo! >= filters.comp`
  // alone behaves identically. Kept for fidelity to the ported source and
  // because it reads as intentional rather than relying on a coercion a
  // future reader might not expect — confirmed via mutation testing, which
  // could not distinguish the two forms on any real input.
  if (filters.comp && !(row.lo && row.lo >= filters.comp)) return false;
  if (filters.fresh) {
    if (row.days == null || row.days > filters.fresh) return false;
  }
  if (filters.hideDone && !statusIsOpen(row.status ?? null)) return false;
  // Uses `hasBit` (`bitset.ts`) rather than inlining the bit math a second
  // time — this line used to duplicate it directly; the formula now exists
  // in exactly one place, shared with the client-side check `/api/search`'s
  // response feeds into `useSearchBits`.
  if (bits && !hasBit(bits, index)) return false;
  return true;
}

/* ─ active-filter chips ─────────────────────────────────────────────────── */

/**
 * Human labels for every filter key, kept in one place so `FilterBar`'s own
 * control labels and the active-filter chip row cannot say two different
 * things about the same key — the same reasoning as `DESC_FIRST` being
 * derived rather than restated in `sort.ts`.
 */
export const FILTER_LABELS: Record<keyof Filters, string> = {
  q: "Search",
  fam: "Family",
  arch: "Archetype",
  sen: "Seniority",
  plat: "Platform",
  fric: "Friction",
  kind: "Kind",
  spons: "Sponsor",
  ai: "AI-facing",
  wp: "Workplace",
  live: "Posting",
  fit: "Fit",
  fresh: "Posted",
  comp: "Comp",
  hideDone: "Hide actioned",
};

/** One active filter, ready to render as a removable chip. */
export type ActiveFilter = {
  key: keyof Filters;
  label: string;
  /** What to show after the label — omitted entirely for `hideDone`, which
   *  has no value beyond being on. */
  display: string | null;
};

/**
 * Every filter currently off its default, in a fixed order matching
 * `FILTER_LABELS` — not the object's own key order, which JS does not
 * guarantee for a type built from a generic `Record`.
 *
 * A chip's `×` clears exactly that key back to `defaults[key]` — never to
 * `""`/`0` as a hardcoded literal, which is exactly the `fit: 0` vs
 * `fit: 60` drift the spec's own reset-filters section calls out. Reusing
 * `defaults` here is what makes a single-filter clear and "reset filters"
 * (`setFilters(null)`) agree by construction rather than by two people
 * remembering to keep two numbers in sync.
 */
export function describeActiveFilters(
  filters: Filters,
  defaults: Filters
): ActiveFilter[] {
  const order: (keyof Filters)[] = [
    "q", "fam", "arch", "sen", "plat", "fric", "kind", "spons",
    "ai", "wp", "live", "fit", "fresh", "comp", "hideDone",
  ];

  const out: ActiveFilter[] = [];
  for (const key of order) {
    if (filters[key] === defaults[key]) continue;

    const label = FILTER_LABELS[key];
    let display: string | null;
    switch (key) {
      case "arch":
        display = archetypeLabel(filters.arch);
        break;
      case "fit":
        display = `≥ ${filters.fit}`;
        break;
      case "comp":
        display = `≥ $${Math.round((filters.comp as number) / 1000)}K`;
        break;
      case "fresh":
        display = `last ${filters.fresh} days`;
        break;
      case "hideDone":
        display = null;
        break;
      case "q":
        display = `"${filters.q}"`;
        break;
      default:
        display = filterOptionLabel(key, String(filters[key]));
    }
    out.push({ key, label, display });
  }
  return out;
}
