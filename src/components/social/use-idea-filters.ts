"use client";

import { useMemo } from "react";
import { throttle, useQueryStates } from "nuqs";
import { buildIdeaFilterParsers } from "@/lib/social-filters";

/**
 * Same shape as the job board's `useJobFilters`: called independently by
 * whichever components need filter state, so nuqs keeps every subscriber in
 * sync through the URL without one component's re-render cascading into
 * another's.
 */
export function useIdeaFilters(pillarKeys: string[]) {
  const parsers = useMemo(() => {
    const base = buildIdeaFilterParsers(pillarKeys);
    return { ...base, q: base.q.withOptions({ limitUrlUpdates: throttle(300) }) };
  }, [pillarKeys]);

  return useQueryStates(parsers);
}
