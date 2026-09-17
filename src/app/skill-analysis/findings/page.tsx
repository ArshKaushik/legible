import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Findings" };

export default function SkillAnalysisFindingsPage() {
  return (
    <ViewStub title="Findings" owner="15c">
      The five findings the whole analysis turns on, and the corrections it had to make to itself.
    </ViewStub>
  );
}
