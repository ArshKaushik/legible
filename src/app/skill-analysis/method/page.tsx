import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Method" };

export default function SkillAnalysisMethodPage() {
  return (
    <ViewStub title="Method" owner="15e">
      How every score, mass and percentage in here was produced, and what it cannot tell you.
    </ViewStub>
  );
}
