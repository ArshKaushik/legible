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
 *
 * `tableView` (13b) is the accessibility pass's own requirement: an SVG bar
 * chart has no text content a screen reader can read row by row, and Recharts'
 * `accessibilityLayer` only narrates one value at a time as you tab through
 * it. A real `<table>` behind a native `<details>` disclosure gives the exact
 * same numbers a sighted reader gets from the bars, collapsed by default so
 * it costs nothing on the common path — this is *every* chart's fallback, so
 * it lives here once rather than being rebuilt per chart.
 */
export function Figure({
  claim,
  caption,
  note,
  children,
  tableView,
  className,
}: {
  claim?: string;
  caption?: string;
  note?: string;
  children: React.ReactNode;
  tableView?: React.ReactNode;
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
      {tableView ? (
        <details className="mt-3 group/disclosure">
          <summary className="w-fit cursor-pointer rounded-sm text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            View as a table
          </summary>
          <div className="mt-2 max-w-prose overflow-x-auto rounded-md border">
            {tableView}
          </div>
        </details>
      ) : null}
      {note ? (
        <p className="mt-3 max-w-prose text-xs text-muted-foreground">{note}</p>
      ) : null}
    </figure>
  );
}
