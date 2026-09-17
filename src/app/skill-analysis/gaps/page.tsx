import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Diagnosis" };

export default function SkillAnalysisGapsPage() {
  return (
    <ViewStub title="Diagnosis" owner="15c">
      The capability-against-legibility scatter and the Pareto ranking, plus the three gap-type tables.
    </ViewStub>
  );
}
