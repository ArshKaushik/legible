import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Market" };

export default function SkillAnalysisMarketPage() {
  return (
    <ViewStub title="Market" owner="15e">
      What the 49 ads actually screen on, by capability and by cluster.
    </ViewStub>
  );
}
