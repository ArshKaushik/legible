import type { Metadata } from "next";
import { IdeasView } from "@/components/social/ideas-view";
import { getSocial, assertSocialIntegrity } from "@/server/social";

export const metadata: Metadata = { title: "Idea bank" };

export default async function SocialIdeasPage() {
  const data = await getSocial();
  await assertSocialIntegrity();

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <header className="mb-6 max-w-prose">
        <h1 className="text-2xl font-semibold">Idea bank</h1>
        <p className="text-muted-foreground mt-2 text-base">
          Every one is sourced from something you already have, so none of them start from a blank
          page. Click for a full draft you can copy. Times are estimates.
        </p>
      </header>

      <IdeasView ideas={data.ideas} pillars={data.pillars} />
    </div>
  );
}
