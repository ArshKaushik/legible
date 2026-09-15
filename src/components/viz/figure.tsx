import { cn } from "@/lib/utils";

/**
 * The shared frame for EVERY graphic, chart or diagram.
 *
 * This is the thing that makes eleven graphics read as one product. Anything
 * with a scale goes through ChartContainer inside this frame; anything that
 * is a diagram (a concept, a proportion, a sequence) is hand-built inside the
 * same frame. Same caption typography, same padding, same note treatment, so
 * the reader cannot tell which is which.
 *
 * `claim` is the one-sentence finding, set larger than body. You should be
 * able to get the point without reading the chart — dashboard.html added this
 * after a round of UX feedback and it was the single biggest readability win.
 */
export function Figure({
  claim,
  caption,
  note,
  children,
  className,
}: {
  claim?: string;
  caption?: string;
  note?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <figure className={cn("border-t pt-4", className)}>
      {claim ? (
        <p className="mb-3 max-w-prose text-base font-medium text-foreground">
          {claim}
        </p>
      ) : null}
      {caption ? (
        <figcaption className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {caption}
        </figcaption>
      ) : null}
      {children}
      {note ? (
        <p className="mt-3 max-w-prose text-xs text-muted-foreground">{note}</p>
      ) : null}
    </figure>
  );
}
