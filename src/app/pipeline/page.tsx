import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { PipelineView } from "@/components/pipeline/pipeline-view";
import { newGradRow } from "@/lib/newgrad";
import { getJobs, getNewGrad } from "@/server/harvest";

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
  const [jobs, newGrad] = await Promise.all([getJobs(), getNewGrad()]);
  // New Grad 2027 cards with their own status (2026-12-01). A card whose
  // posting is in Open roles shares that row's id, so it is already in `jobs`.
  const programs = newGrad.map((entry, i) => newGradRow(entry, jobs.length + i));

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Pipeline"
        lede="Every role you have touched, grouped by stage. Untouched roles stay on the board."
      />
      <PipelineView jobs={[...jobs, ...programs]} />
    </div>
  );
}
