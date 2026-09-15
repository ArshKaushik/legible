import type { Metadata } from "next";
import { ListChecks } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Pipeline" };

export default function PipelinePage() {
  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <ComingSoon
        icon={ListChecks}
        title="Nothing to track yet"
        description="This groups roles by the status you've set — saved, reaching out, applied, screening, onsite. It needs statuses to exist first, and those land with the board."
        blockedOn="the same state layer as Open roles"
      />
    </div>
  );
}
