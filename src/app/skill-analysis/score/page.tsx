import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Scorecard" };

export default function SkillAnalysisScorePage() {
  return (
    <ViewStub title="Scorecard" owner="15d">
      Thirty-five capabilities scored twice, as a dumbbell chart, plus what the conversation moved.
    </ViewStub>
  );
}
