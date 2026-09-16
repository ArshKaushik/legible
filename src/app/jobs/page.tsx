import type { Metadata } from "next";
import { Suspense } from "react";
import { getFacets, getJobs } from "@/server/harvest";
import { JobsView } from "@/components/jobs/jobs-view";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "Open roles" };

export default async function JobsPage() {
  const [jobs, facets] = await Promise.all([getJobs(), getFacets()]);

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <header className="mb-6 max-w-prose">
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
        <JobsView jobs={jobs} facets={facets} />
      </Suspense>
    </div>
  );
}
