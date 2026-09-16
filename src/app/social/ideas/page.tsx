import type { Metadata } from "next";
import Link from "next/link";
import { Lightbulb } from "lucide-react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export const metadata: Metadata = { title: "Idea bank" };

/**
 * Genuinely not built yet — phase 14b's own filter bar, list and detail
 * panel land here. `@shadcn/empty`, not a bare "coming soon": the copy names
 * what is missing and why, matching the placeholder convention the job
 * board itself used for `/jobs` and `/pipeline` before phase 3/9 filled
 * them in.
 */
export default function SocialIdeasPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-5 py-6 md:px-8 md:py-8">
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Lightbulb aria-hidden />
          </EmptyMedia>
          <EmptyTitle>The idea bank isn&rsquo;t wired up yet</EmptyTitle>
          <EmptyDescription>
            22 ideas plus whatever you add, filterable by pillar, platform and minutes, with a
            detail panel and a &ldquo;mark as posted&rdquo; control. That&rsquo;s phase 14b&rsquo;s
            work.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link href="/social/start" className="text-sm underline underline-offset-4">
            Back to Start here
          </Link>
        </EmptyContent>
      </Empty>
    </div>
  );
}
