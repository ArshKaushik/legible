"use client";

import { useMemo } from "react";
import { throttle, useQueryStates } from "nuqs";
import { buildFilterParsers } from "@/lib/filters";
import type { Facets } from "@/lib/job";

/**
 * The one place `useQueryStates` is actually called. Both `FilterBar` and
 * `JobsView` call this hook independently rather than one owning the state
 * and passing it to the other as props — that is what "FilterBar reads its
 * own state from nuqs rather than taking props" means. nuqs keeps every
 * subscriber to the same keys in sync through the URL, so two independent
 * calls stay identical without either component re-rendering because of
 * the other's prop changes. A keystroke in the search box updates `q` for
 * whoever reads it; it does not re-render eleven Selects that read
 * everything BUT `q`, because each Select is its own subscriber only to
 * the parts of state it renders (see `filter-bar.tsx`).
 *
 * The parser map is rebuilt from `facets` on every call rather than cached
 * at module scope, because `facets` comes from the harvest and can change
 * between builds — see `buildFilterParsers`'s own doc comment.
 */
export function useJobFilters(facets: Facets) {
  const parsers = useMemo(() => {
    const base = buildFilterParsers(facets);
    return {
      ...base,
      // Reads stay synchronous; only the HISTORY WRITE is throttled, so the
      // input never lags a keystroke and the slider never lags a drag frame
      // — only how often the URL bar itself updates is capped.
      q: base.q.withOptions({ limitUrlUpdates: throttle(300) }),
      fit: base.fit.withOptions({ limitUrlUpdates: throttle(200) }),
    };
  }, [facets]);

  return useQueryStates(parsers);
}
