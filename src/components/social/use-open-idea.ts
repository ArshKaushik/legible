"use client";

import { parseAsString, useQueryState } from "nuqs";

/**
 * Which idea's detail panel is open, shared across every `/social/*` route
 * via the URL rather than component state owned by one page — the same
 * mechanism `FilterBar`/`JobsView` already use for filters, applied to a new
 * problem. The idea bank and the twelve-week log both need to open the
 * IDENTICAL panel instance (mounted once, in `layout.tsx`, via
 * `IdeaSheetHost`): a week's post button and an idea-bank row must show the
 * same `posted` state for the same idea regardless of which view opened it,
 * which two independent panels could not guarantee.
 *
 * Deliberately not the job board's own pattern (`useState<string | null>` in
 * `JobsView`) — the job board's panel only ever opens from the one table
 * that owns it, so no cross-route sharing problem exists there.
 */
export function useOpenIdea() {
  return useQueryState("idea", parseAsString);
}
