import type { Metadata } from "next";
import { IdeasView } from "@/components/social/ideas-view";
import { getSocial, assertSocialIntegrity } from "@/server/social";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Idea bank" };

export default async function SocialIdeasPage() {
  const data = await getSocial();
  await assertSocialIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader title="Idea bank" className="mb-6">
        Every one is sourced from something you already have, so none of them start from a blank
        page. Click for a full draft you can copy. Times are estimates.
      </PageHeader>

      <IdeasView ideas={data.ideas} pillars={data.pillars} />
    </div>
  );
}
