import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Every page's title and helper text, stacked: the title, then the helper
 * text underneath across the full content width. Short titles sat beside
 * their helper text for a while (2026-11-26); the user asked for the stacked
 * layout back, with the helper text at full width (2026-11-30).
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
  return (
    <header className={cn("mb-8 flex flex-col gap-2", className)}>
      <h1 className="text-3xl font-medium">{title}</h1>
      {text ? <p className="text-muted-foreground text-base">{text}</p> : null}
    </header>
  );
}
