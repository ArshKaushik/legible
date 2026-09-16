import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { PipelineView } from "@/components/pipeline/pipeline-view";
import { getJobs } from "@/server/harvest";

export const metadata: Metadata = { title: "Pipeline" };

/**
 * The same rows as `/jobs`, grouped by the status you set.
 *
 * Server-rendered rows, client-side grouping: the harvest half is a plain
 * `getJobs()` read, and the status half comes from the provider the root
 * layout already seeded — so this route costs no second state fetch, and a
 * status set on `/jobs` is already here when you navigate across.
 */
export default async function PipelinePage() {
  const jobs = await getJobs();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Pipeline"
        lede="Every role you have touched, grouped by where it is. In pipeline order, not alphabetical — so the page reads as a funnel. Untouched roles stay on the board."
      />
      <PipelineView jobs={jobs} />
    </div>
  );
}
