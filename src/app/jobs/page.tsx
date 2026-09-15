import type { Metadata } from "next";
import { Table2 } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";
import { getMeta } from "@/server/harvest";

export const metadata: Metadata = { title: "Open roles" };

export default async function JobsPage() {
  const meta = await getMeta();
  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <ComingSoon
        icon={Table2}
        title="The board isn't wired up yet"
        description={`All ${meta.n_jobs} roles are already on disk — ${meta.n_live} of them live, ${meta.n_withcomp} with stated pay. What's missing is the part that lets you mark one as applied and have it still be there tomorrow.`}
        blockedOn="the file-backed state layer, so a status has somewhere to live other than one browser's localStorage"
      />
    </div>
  );
}
