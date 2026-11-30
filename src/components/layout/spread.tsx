import { cn } from "@/lib/utils";

/**
 * A reading section that uses the whole width: text on the left at a
 * readable measure, its figures on the right, which stay in view (sticky)
 * while the text scrolls past them. Without room for both, they stack, text first.
 *
 * Why it exists (2026-11-25): the reading pages were one capped column
 * (`max-w-2xl`/`3xl`), so on a 1440px screen their content stopped at
 * 57–82% of the width and the rest was empty. Stretching the text instead
 * would give 150-character lines; paragraphs keep their own `max-w-prose`
 * and the space goes to the figures.
 *
 * Two columns are decided by the space this block actually has (a container
 * query, `@3xl` = 48rem), not by the viewport: Skill Analysis pages sit
 * beside a second nav, so at the same screen width they have ~200px less.
 * The first version split at a viewport breakpoint with a fixed 68ch text
 * column, which left their figures a 190px sliver. The split is 3:2.
 * `Pair` waits for `@4xl` (56rem): two full charts side by side need more
 * room than text beside a figure.
 */
export function Spread({
  children,
  aside,
  sticky = true,
  className,
}: {
  children: React.ReactNode;
  aside: React.ReactNode;
  sticky?: boolean;
  className?: string;
}) {
  return (
    <div className="@container">
      <div
        className={cn(
          "grid items-start gap-x-12 gap-y-8 @3xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]",
          className
        )}
      >
        <div className="flex min-w-0 flex-col gap-6">{children}</div>
        <aside className={cn("flex min-w-0 flex-col gap-6", sticky && "@3xl:sticky @3xl:top-8")}>
          {aside}
        </aside>
      </div>
    </div>
  );
}

/** Independent blocks (prose sections, charts, cards) laid two across once
 *  this block has room for it — the same container query as `Spread`. */
export function Pair({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="@container">
      <div className={cn("grid items-start gap-x-12 gap-y-6 @4xl:grid-cols-2", className)}>
        {children}
      </div>
    </div>
  );
}
