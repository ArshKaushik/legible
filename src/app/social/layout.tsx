import type { Metadata } from "next";
import { IdeaSheetHost } from "@/components/social/idea-sheet-host";
import { SocialNav } from "@/components/social/social-nav";
import { getSocial } from "@/server/social";

export const metadata: Metadata = {
  title: { default: "Social", template: "%s · Social · Legible" },
};

export default async function SocialLayout({ children }: LayoutProps<"/social">) {
  const data = await getSocial();

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="px-5 md:px-8">
        <SocialNav />
      </div>
      {children}
      {/* One shared panel for every route under /social — see
          `use-open-idea.ts` for why this can't be owned by whichever page
          happens to open it. `getSocial()` is cached (React `cache()` +
          harvest.ts-style memo), so this second call costs nothing extra;
          `/social/ideas/page.tsx` calls it again for its own render. */}
      <IdeaSheetHost ideas={data.ideas} pillars={data.pillars} />
    </div>
  );
}
