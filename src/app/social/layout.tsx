import type { Metadata } from "next";
import { SocialNav } from "@/components/social/social-nav";

export const metadata: Metadata = {
  title: { default: "Social", template: "%s · Social · Legible" },
};

export default function SocialLayout({ children }: LayoutProps<"/social">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="px-5 md:px-8">
        <SocialNav />
      </div>
      {children}
    </div>
  );
}
