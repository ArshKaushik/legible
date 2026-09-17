import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Now" };

export default function SkillAnalysisNowPage() {
  return (
    <ViewStub title="Now" owner="15b">
      The current month&rsquo;s checkpoint, the moves in flight, and what is owed this week.
    </ViewStub>
  );
}
