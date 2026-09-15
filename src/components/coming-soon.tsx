import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Button } from "@/components/ui/button";

/**
 * Honest placeholder. Names what is missing and WHY, rather than "coming
 * soon" — both of these routes are blocked on the same thing, and saying so
 * is more useful than a shrug.
 */
export function ComingSoon({
  icon: Icon,
  title,
  blockedOn,
  description,
}: {
  icon: LucideIcon;
  title: string;
  blockedOn: string;
  description: string;
}) {
  return (
    <Empty className="min-h-[60vh] border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <p className="text-muted-foreground text-xs">
          Blocked on: {blockedOn}
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" render={<Link href="/method" />}>
            How the data was built
          </Button>
          <Button variant="ghost" size="sm" render={<Link href="/companies" />}>
            Browse companies
          </Button>
        </div>
      </EmptyContent>
    </Empty>
  );
}
