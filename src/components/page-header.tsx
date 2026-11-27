import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Titles up to this many characters sit beside their helper text; longer
 * ones keep it underneath. The user's rule (2026-11-26): use the empty
 * space next to a short title, but don't squeeze a long one. 20 splits the
 * app's titles cleanly: "Recently funded" (15) goes beside, "Cut on market
 * relevance" (23) goes underneath.
 */
export const SIDE_BY_SIDE_MAX = 20;

export function sideBySide(title: string): boolean {
  return title.length <= SIDE_BY_SIDE_MAX;
}

/**
 * Every page's title and helper text. The helper text always keeps a
 * reading width (`max-w-prose`, DESIGN.md › Layout). When the title is
 * short, the two share a line from 48rem of content width up, on a shared
 * baseline, which gives the page back the height of one stacked line. In
 * narrower containers it stacks either way.
 */
export function PageHeader({
  title,
  lede,
  children,
  className,
}: {
  title: string;
  /** The helper text. `children` works too, for text with markup in it. */
  lede?: ReactNode;
  children?: ReactNode;
  /** Spacing below; defaults to mb-8. */
  className?: string;
}) {
  const text = lede ?? children;
  const beside = sideBySide(title);
  return (
    <header className={cn("@container mb-8", className)}>
      <div
        className={cn(
          "flex flex-col gap-2",
          beside && "@3xl:flex-row @3xl:items-baseline @3xl:gap-10"
        )}
      >
        <h1 className={cn("text-3xl font-medium", beside && "@3xl:shrink-0")}>{title}</h1>
        {text ? <p className="text-muted-foreground max-w-prose text-base">{text}</p> : null}
      </div>
    </header>
  );
}
