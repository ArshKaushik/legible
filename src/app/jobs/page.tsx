import type { Metadata } from "next";
import { getJobs } from "@/server/harvest";
import { JobsView } from "@/components/jobs/jobs-view";

export const metadata: Metadata = { title: "Open roles" };

export default async function JobsPage() {
  const jobs = await getJobs();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <header className="mb-6 max-w-prose">
        <h1 className="text-2xl font-semibold">Open roles</h1>
        <p className="text-muted-foreground mt-2 text-base">
          Every design role reachable through a public job-board API, scored against your
          profile. No filters or sorting yet — every row, in harvest order.
        </p>
      </header>
      <JobsView jobs={jobs} />
    </div>
  );
}
