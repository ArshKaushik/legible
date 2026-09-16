import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck } from "lucide-react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export const metadata: Metadata = { title: "Twelve weeks" };

/** Genuinely not built yet — phase 14d's shipped/result log lands here. */
export default function SocialWeeksPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-5 py-6 md:px-8 md:py-8">
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CalendarCheck aria-hidden />
          </EmptyMedia>
          <EmptyTitle>The twelve-week log isn&rsquo;t wired up yet</EmptyTitle>
          <EmptyDescription>
            Each week&rsquo;s substantial and light post, a shipped toggle, and a free-text result
            — cross-linked into the idea bank&rsquo;s own panel. That&rsquo;s phase 14d&rsquo;s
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
