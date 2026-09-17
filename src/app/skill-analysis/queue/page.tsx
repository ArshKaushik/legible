import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Queue" };

export default function SkillAnalysisQueuePage() {
  return (
    <ViewStub title="Queue" owner="15b">
      The six moves in cost order, with the cumulative-hours track and the point where half the problem closes.
    </ViewStub>
  );
}
