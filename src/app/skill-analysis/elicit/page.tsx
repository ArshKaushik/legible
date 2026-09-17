import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Elicitation" };

export default function SkillAnalysisElicitPage() {
  return (
    <ViewStub title="Elicitation" owner="15d">
      The full elicitation record — thirteen blocks, now parsed into rows rather than one 22KB blob.
    </ViewStub>
  );
}
