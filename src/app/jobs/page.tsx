import type { Metadata } from "next";
import { Suspense } from "react";
import { getCompanies, getFacets, getJobs } from "@/server/harvest";
import { JobsView } from "@/components/jobs/jobs-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Open roles" };

export default async function JobsPage() {
  const [jobs, facets, companies] = await Promise.all([getJobs(), getFacets(), getCompanies()]);

  return (
    // The virtualiser needs a bounded, independently-scrolling region for the
    // table (`getScrollElement` measures a real overflow container, not the
    // whole window) — "own scroll container rather than window scroll" per
    // the phase-7a spec.
    //
    // Previously `h-[calc(100dvh-13rem)]` — a guessed constant for how much
    // space the header/filter-bar/chips/sort-bar take up, which the original
    // comment here already flagged as fragile ("changes with how many filter
    // chips happen to be showing"). Whenever the real chrome was shorter
    // than 13rem, the table got LESS room than the page actually had —
    // visible as a table that stops a few rows short with dead space below
    // it. `h-full` instead asks for exactly what's available: `<main>` in
    // the root layout already has `flex-1` inside a `min-h-dvh` container,
    // so it resolves to a genuine, definite height (this is the standard
    // "sidebar + fill-remaining-space" flex pattern, not a percentage guess
    // stacked on an undefined parent) — no constant to keep recalibrating.
    <div className="flex h-full min-h-[24rem] flex-col px-5 py-6 md:px-8 md:py-8">
      <header className="mb-6 max-w-prose shrink-0">
        <h1 className="text-2xl font-semibold">Open roles</h1>
        <p className="text-muted-foreground mt-2 text-base">
          Every design role reachable through a public job-board API, scored against your
          profile.
        </p>
      </header>
      {/* nuqs's Next adapter calls useSearchParams() internally (inside
          FilterBar/useJobFilters), which Next refuses to statically
          prerender without a Suspense boundary above it — the page would
          otherwise fail the production build with "useSearchParams()
          should be wrapped in a suspense boundary". The fallback only
          shows for the instant it takes to read the search string, which
          is already available synchronously on first paint in the browser;
          it exists for the static-export code path, not for a real wait. */}
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <JobsView jobs={jobs} facets={facets} companies={companies} />
      </Suspense>
    </div>
  );
}
