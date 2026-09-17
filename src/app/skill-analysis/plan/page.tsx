import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Calendar" };

export default function SkillAnalysisPlanPage() {
  return (
    <ViewStub title="Calendar" owner="15c">
      Six months, each with its own items and a checkpoint you can pass or miss.
    </ViewStub>
  );
}
