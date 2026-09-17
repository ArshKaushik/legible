import type { Metadata } from "next";
import { ViewStub } from "@/components/skill-analysis/view-stub";

export const metadata: Metadata = { title: "Moves" };

export default function SkillAnalysisMovesPage() {
  return (
    <ViewStub title="Moves" owner="15b">
      All six move cards, each with a checkbox that persists — the one view here that writes state.
    </ViewStub>
  );
}
