import Link from "next/link";
import { Hammer } from "lucide-react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

/**
 * Shared placeholder for the twelve views 15b–15e still have to build.
 *
 * One component rather than thirteen hand-rolled copies: the only thing that
 * differs per view is which sub-phase owns it and what it will hold, and a
 * copy-pasted `Empty` block times twelve is how those drift apart. Same
 * convention the job board used for `/jobs` and `/pipeline` before phases 3
 * and 9 filled them in — name what is missing and who owns it, never a bare
 * "coming soon".
 */
export function ViewStub({
  title,
  owner,
  children,
}: {
  title: string;
  /** The sub-phase that fills this view in, e.g. `15c`. */
  owner: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 items-center justify-center px-5 py-6 md:px-8 md:py-8">
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Hammer aria-hidden />
          </EmptyMedia>
          <EmptyTitle>{title} isn&rsquo;t built yet</EmptyTitle>
          <EmptyDescription>
            {children} That&rsquo;s phase {owner}&rsquo;s work.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link href="/skill-analysis/now" className="text-sm underline underline-offset-4">
            Back to Now
          </Link>
        </EmptyContent>
      </Empty>
    </div>
  );
}
