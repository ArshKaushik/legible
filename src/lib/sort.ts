import type { SortingState } from "@tanstack/react-table";
import { createParser } from "nuqs";
import { COLUMNS, COLUMN_ORDER } from "./columns";

/**
 * Sort state, its URL encoding, and the one piece of adapter logic TanStack
 * cannot express through flags.
 *
 * Pure on purpose — no React, no table instance — so every rule below is
 * testable without rendering anything, and `jobs-view.tsx`'s adapter stays
 * the three lines the spec asks for.
 */

/**
 * Priority ascending: 1 first. This is the order the board is *for* — the
 * priority ordinal exists so the top of the list is the part worth your
 * attention, which is also why pagination was rejected.
 *
 * Frozen for the same reason `DEFAULT_STATE` is (bug #19): it is handed out
 * by reference from `resolveSorting`, and a caller mutating it would poison
 * the default for the whole process. TanStack never mutates sorting state —
 * every branch of its `toggleSorting` builds a new array — so freezing costs
 * nothing and closes the hole.
 */
export const DEFAULT_SORTING: SortingState = Object.freeze([
  Object.freeze({ id: "pri", desc: false }),
]) as unknown as SortingState;

/** Twelve stacked levels is not a sort, it is a hash. */
export const MAX_SORT_LEVELS = 4;

/**
 * The columns that read best high-first, DERIVED from the column defs rather
 * than restated here.
 *
 * The spec writes this as a literal `new Set(["fit", "comp"])`, which would be
 * a second source of truth for a fact `columns.ts` already declares via
 * `sortDescFirst: true`. Deriving it means the two cannot drift — the same
 * reasoning that moved `/system`'s distribution off hardcoded literals. The
 * test pins the derived value to `{fit, comp}`, so a stray `sortDescFirst`
 * on a third column is a test failure rather than a silent behaviour change.
 */
export const DESC_FIRST: ReadonlySet<string> = new Set(
  COLUMNS.filter((c) => c.sortDescFirst === true).map((c) => c.id as string)
);

const SORTABLE_IDS: ReadonlySet<string> = new Set(COLUMN_ORDER);

/* ─ URL encoding ────────────────────────────────────────────────────────── */

/**
 * `?sort=pri.asc,fit.desc` — compact, not JSON.
 *
 * A URL is something you paste into a message or keep in a bookmark, so the
 * encoding is part of the product. `%5B%7B%22id%22%3A%22pri%22...` is the
 * same information and unreadable.
 *
 * Deliberately forgiving, because this string is hand-editable: unknown
 * columns, duplicate columns, junk directions and excess levels are dropped
 * individually rather than failing the whole parameter. A URL that is 90%
 * right should sort 90% right, not silently reset to the default — but one
 * that yields nothing usable returns `null`, which nuqs resolves to the
 * default.
 */
export function parseSortParam(raw: string): SortingState | null {
  const out: SortingState = [];
  const seen = new Set<string>();

  for (const part of raw.split(",")) {
    const token = part.trim();
    if (!token) continue;

    const dot = token.indexOf(".");
    const id = dot === -1 ? token : token.slice(0, dot);
    const dir = dot === -1 ? "" : token.slice(dot + 1);

    if (!SORTABLE_IDS.has(id) || seen.has(id)) continue;

    let desc: boolean;
    if (dir === "asc") desc = false;
    else if (dir === "desc") desc = true;
    // A bare `?sort=fit` means "sort by fit" — honour the column's own first
    // direction rather than guessing ascending, so a typed URL behaves the
    // same as clicking the header once.
    else if (dir === "") desc = DESC_FIRST.has(id);
    else continue;

    seen.add(id);
    out.push({ id, desc });
    if (out.length === MAX_SORT_LEVELS) break;
  }

  return out.length ? out : null;
}

export function serializeSortParam(state: SortingState): string {
  return state.map((s) => `${s.id}.${s.desc ? "desc" : "asc"}`).join(",");
}

/**
 * The nuqs parser. Defined here, next to the functions it wraps; phase 5
 * mounts `<NuqsAdapter>` and swaps `jobs-view`'s `useState` for
 * `useQueryState(sortParser)`. Building it now costs nothing and keeps the
 * encoding in one place.
 */
export const sortParser = createParser<SortingState>({
  parse: parseSortParam,
  serialize: serializeSortParam,
});

/* ─ the adapter's core ──────────────────────────────────────────────────── */

export type SortResolution = {
  sorting: SortingState;
  /**
   * `false` once the user has chosen a sort themselves.
   *
   * A sibling boolean, never a field on the sort entries: `SortingState` must
   * stay a valid `{id, desc}[]` for TanStack, which reads it structurally.
   *
   * It is not the same question as "does `sorting` equal `DEFAULT_SORTING`" —
   * clicking Priority-ascending explicitly lands on the same array as the
   * default, but it was a choice, so 4b's "reset sort" affordance should
   * still appear. `soft` distinguishes "never touched" from "chose this".
   */
  soft: boolean;
};

/**
 * Turn whatever TanStack produced into the state we actually keep.
 *
 * Two things it fixes, both of which TanStack cannot express through flags:
 *
 * 1. **Never empty.** `enableSortingRemoval` governs plain-click removal and
 *    `enableSortingRemoval && enableMultiRemove` governs shift-click, so
 *    "no removal on plain click, removal on shift-click" is not reachable
 *    from the options object. Both stay `true` and the empty case is caught
 *    here: removing the last level snaps back to the default rather than
 *    leaving the table in harvest order, which is not an order anyone asked
 *    for. (Confirmed in `RowSorting.js`: the `remove` branch is
 *    `old.filter(d => d.id !== column.id)`, which yields `[]` from a
 *    single-level sort.)
 *
 * 2. **Any explicit change adopts.** Once you have chosen a sort, the default
 *    is no longer "soft", even if you chose the very sort that was the
 *    default.
 *
 * `MAX_SORT_LEVELS` is enforced here as well as via `maxMultiSortColCount`,
 * because the table option only applies to TanStack's own `add` branch — a
 * sort arriving from a hand-edited URL never passes through it.
 */
export function resolveSorting(next: SortingState): SortResolution {
  if (next.length === 0) return { sorting: DEFAULT_SORTING, soft: true };
  return { sorting: next.slice(0, MAX_SORT_LEVELS), soft: false };
}
