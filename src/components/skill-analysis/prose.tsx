import { cn } from "@/lib/utils";

/**
 * The shared renderer for every hand-authored `content/skill-analysis/*.html`
 * fragment — the port of the prototype's `.longform` rule set
 * (`dashboard.html:341–355`) and its `proseBlock()` helper (`:4285–4290`).
 *
 * Extracted rather than inlined because 15c alone renders NINE fragments
 * across four views, and the fragments are real documents: between them they
 * use `h2`–`h4`, `p`, `strong`, `em`, `code`, `hr`, `ul`/`li` and full
 * `<table>`s with `thead`/`th`/`tbody`/`td`. Styling that per call site is
 * where the drift would be.
 *
 * Three details that are corrections rather than ports:
 *
 *   - `[&_code]:text-foreground` is explicit. Bug #134 was exactly this
 *     shape — inline `<code>` inheriting an ambient `text-muted-foreground`
 *     from its parent paragraph and landing at 4.34:1. The fragments here
 *     contain `<code>` (channels-prose does, twice), so the fix belongs in
 *     the shared component rather than waiting to be rediscovered.
 *   - Vertical spacing sits on the 4px grid (2026-11-26 unslop pass): it
 *     was 14px under paragraphs and lists and 10px/6px under headings.
 *   - `overflow-x-auto` is the safety valve for the table-heavy fragments.
 *     `type-b.html` is a 5-column, 13-row table inside a reading-width
 *     column; if a cell's min-content width ever exceeds that, this scrolls
 *     with a visible affordance instead of silently clipping, which is the
 *     failure bug #157 shipped past two gates and a screenshot.
 *
 * The HTML is self-generated (converted from the analysis markdown by a
 * converter that no longer exists) and never contains user input — the same
 * trust boundary the source document states for its own `innerHTML` use
 * (`dashboard.html:2283–2284`).
 */
export function Prose({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(
        "text-muted-foreground max-w-prose overflow-x-auto text-sm leading-relaxed",
        "[&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        "[&_h2]:text-foreground [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:text-lg [&_h2]:font-medium",
        "[&_h3]:text-foreground [&_h3]:mt-7 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-medium",
        "[&_h4]:text-foreground [&_h4]:mt-5 [&_h4]:mb-2 [&_h4]:text-sm [&_h4]:font-medium",
        "[&_h5]:text-foreground [&_h5]:mt-5 [&_h5]:mb-2 [&_h5]:text-sm [&_h5]:font-medium",
        "[&_p]:mb-4",
        "[&_strong]:text-foreground [&_strong]:font-semibold",
        "[&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5",
        "[&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-5",
        "[&_li]:mb-1",
        "[&_blockquote]:border-border [&_blockquote]:text-foreground [&_blockquote]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:pl-4",
        "[&_code]:bg-muted [&_code]:text-foreground [&_code]:rounded-sm [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-xs",
        "[&_hr]:border-border [&_hr]:my-6",
        "[&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-2",
        "[&_table]:my-4 [&_table]:w-full [&_table]:text-xs",
        "[&_th]:border-border [&_th]:border-b [&_th]:pr-3 [&_th]:pb-1.5 [&_th]:text-left [&_th]:font-medium",
        "[&_th]:text-foreground",
        "[&_td]:border-border/60 [&_td]:border-b [&_td]:py-1.5 [&_td]:pr-3 [&_td]:align-top",
        className
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * The prototype's `claim()` (`dashboard.html:4291–4296`) — one sentence,
 * larger than body, stating the finding before any detail supports it. Its
 * own CSS carries a left rule in the legibility hue (`:358–360`); under the
 * neutral preset that becomes `border-primary`, the one accent the theme has.
 */
export function Claim({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    // Both widths are `max-w-prose` rather than the source's 60ch/64ch: phase
    // 0b deliberately dropped the bespoke `--container-prose` override for
    // Tailwind's built-in, and a one-off arbitrary width here would be drift
    // (and an audit check 27 exception) for a 5ch refinement.
    <div className="border-primary border-l-2 pl-4">
      <p className="text-foreground max-w-prose text-lg font-medium">{children}</p>
      {sub ? <p className="text-muted-foreground mt-1.5 max-w-prose text-sm">{sub}</p> : null}
    </div>
  );
}
