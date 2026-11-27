import type { Metadata } from "next";
import { Suspense } from "react";
import { getCompanies, getFacets, getJobs } from "@/server/harvest";
import { JobsView } from "@/components/jobs/jobs-view";
import { Skeleton } from "@/components/ui/skeleton";
import { dataMode, jobsFor } from "@/lib/dev/worst-case";

export const metadata: Metadata = { title: "Open roles" };

export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  const [real, facets, companies] = await Promise.all([getJobs(), getFacets(), getCompanies()]);
  // Dev-only stress data (`?data=worst|empty|one|huge`); always the real
  // harvest outside development. See src/lib/dev/worst-case.ts.
  const jobs = jobsFor(dataMode((await searchParams).data), real);

  return (
    // The virtualiser needs a bounded, independently-scrolling region for the
    // table (`getScrollElement` measures a real overflow container, not the
    // whole window) — "own scroll container rather than window scroll" per
    // the phase-7a spec.
    //
    // Previously `h-[calc(100dvh-13rem)]` — a guessed constant for the
    // header/filter-bar/chips/sort-bar height, already flagged fragile in
    // the original comment here. A first fix tried `h-full`, reasoning that
    // `<main>`'s `flex-1` inside a `min-h-dvh` container would hand this div
    // a genuine, definite height. MEASURED, not assumed — it was wrong:
    // Playwright's own screenshot came back 28,138px tall (`main`'s
    // `getBoundingClientRect().height` matched exactly), because a `min-`
    // height on a distant ancestor does not count as "definite" for
    // percentage resolution through an intermediate flex-grow layer — the
    // spec's own escape hatch for that ambiguity is `height: auto`, which is
    // what `<main>` actually fell back to, sized by ITS OWN content instead
    // of the viewport. The virtualizer then saw a huge "available" height
    // and rendered ~600 rows to fill it. `h-dvh` fixes this the same way the
    // ORIGINAL 13rem-calc did — a real viewport unit has no ancestor to
    // depend on — but sized correctly instead of by a guessed constant.
    // (Desktop-only per the 2026-09-16 scope decision: on mobile this would
    // overlap Rail's own natural height above it, which is an acceptable
    // trade against not needing a runtime measurement for a device size
    // this project no longer targets.)
    <div className="flex h-dvh min-h-[24rem] flex-col px-5 py-6 md:px-8 md:py-8">
      <header className="mb-6 max-w-prose shrink-0">
        <h1 className="text-3xl font-medium">Open roles</h1>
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
