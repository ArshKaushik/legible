import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export const metadata: Metadata = { title: "Book track" };

/** Genuinely not built yet — phase 14c's chapter grid lands here. */
export default function SocialBooksPage() {
  return (
    <div className="flex flex-1 items-center justify-center px-5 py-6 md:px-8 md:py-8">
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <BookOpen aria-hidden />
          </EmptyMedia>
          <EmptyTitle>The book track isn&rsquo;t wired up yet</EmptyTitle>
          <EmptyDescription>
            Five books, each with a per-chapter toggle grid wired to what you&rsquo;ve actually
            posted. That&rsquo;s phase 14c&rsquo;s work.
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
