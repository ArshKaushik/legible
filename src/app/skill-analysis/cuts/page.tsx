import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Cuts" };

export default function SkillAnalysisCutsPage() {
  return (
    <ViewStub title="Cuts" owner="15e">
      Nine things to stop doing, each with the number that killed it.
    </ViewStub>
  );
}
