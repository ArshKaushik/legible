import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Corpus" };

export default function SkillAnalysisCorpusPage() {
  return (
    <ViewStub title="Corpus" owner="15e">
      All 49 job descriptions behind the analysis, and how the corpus was captured.
    </ViewStub>
  );
}
