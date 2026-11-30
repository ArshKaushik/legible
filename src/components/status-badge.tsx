import {
  Bookmark,
  Building2,
  Circle,
  CircleSlash,
  Eye,
  Handshake,
  Headphones,
  Send,
  Trophy,
  X,
  type LucideIcon,
} from "lucide-react";
import type { VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Badge, badgeVariants } from "@/components/ui/badge";
import { statusLabel, UNTOUCHED_LABEL, type JobStatus } from "@/lib/statuses";

type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

/**
 * Ten states, and colour is not what tells them apart.
 *
 * Five channels, each doing exactly one job:
 *   glyph          -> identity (which of the ten)
 *   fill weight    -> what you must do (4 bands)
 *   dashed border  -> provisional
 *   strikethrough  -> no longer actionable
 *   hue            -> terminal pole, REDUNDANT only (rejected / offer)
 *
 * Pipeline *position* is deliberately not encoded here. It is already carried
 * three times by layout — statusRank() sort order, pipeline grouping, and the
 * Select's item order. Re-encoding it as a ninth grey step in a 20px pill was
 * the original mistake.
 *
 * Note `reach-out` is the ONLY solid chip in the product. The old design had
 * five solid chips competing on hue, so "loudest" was decided by colour;
 * scarcity of fill makes it louder than the orange ever was.
 */

/**
 * "No longer actionable." Applied to the LABEL span, never the badge box —
 * text-decoration crosses replaced content (the SVG) in some engines.
 *
 * `opacity-70` used to be part of this, on top of the strikethrough. Axe's
 * 13b pass measured what that actually did: `rejected` (destructive-on-tint,
 * already 4.00:1 at full opacity, itself under the 4.5:1 AA-body line as a
 * shadcn preset recipe this project does not override) dropped to 3.15:1;
 * `dropped` (`--muted-foreground`, already 4.34:1 at full opacity — a
 * preset-token fact used identically everywhere else in the app) dropped to
 * 2.71:1. Opacity was never one of the FIVE channels this file's own doc
 * comment lists (glyph / fill weight / dashed border / strikethrough / hue)
 * — it was undocumented scope creep that measurably hurt an already-marginal
 * pairing for no documented reason, so it is gone rather than tuned. The
 * remaining ~4.0-4.3:1 gap on those two token pairs is a preset-level
 * characteristic, not something this fix — or this project's "trust the
 * preset" boundary — can close; see bug #131.
 */
const VOID = "line-through decoration-1";

type StatusStyle = {
  icon: LucideIcon;
  variant: BadgeVariant;
  /** extra classes on the badge box */
  chip?: string;
  /** extra classes on the label span */
  label?: string;
};

/**
 * Typed as a Record over the union, so adding a status to src/lib/statuses.ts
 * is a TYPE ERROR until it is styled. The previous cva fell through to a
 * default, which made its "single source of truth" comment aspirational.
 */
export const STATUS_STYLE: Record<JobStatus | "none", StatusStyle> = {
  none: { icon: Circle, variant: "ghost", chip: "text-muted-foreground" },
  "save-later": {
    icon: Bookmark,
    variant: "outline",
    chip: "border-dashed text-muted-foreground",
  },
  interested: { icon: Eye, variant: "outline" },
  "reach-out": { icon: Handshake, variant: "default" },
  applied: { icon: Send, variant: "secondary" },
  screening: { icon: Headphones, variant: "secondary" },
  onsite: { icon: Building2, variant: "secondary" },
  offer: { icon: Trophy, variant: "success" },
  rejected: { icon: X, variant: "destructive", label: VOID },
  dropped: {
    icon: CircleSlash,
    variant: "ghost",
    chip: "text-muted-foreground",
    label: VOID,
  },
};

export function StatusBadge({
  status,
  showLabel = true,
  className,
}: {
  status?: string | null;
  showLabel?: boolean;
  className?: string;
}) {
  const key = (status ?? "none") as JobStatus | "none";
  const style = STATUS_STYLE[key] ?? STATUS_STYLE.none;
  const Icon = style.icon;
  const text = key === "none" ? UNTOUCHED_LABEL : statusLabel(key);

  return (
    <Badge
      variant={style.variant}
      aria-label={showLabel ? undefined : text}
      className={cn(
        // base-mira renders badge icons at 10px, where Building2's window grid
        // and Headphones' lobes vanish — and that interior detail is what
        // discriminates. The glyph is the primary channel, so it gets 12px.
        "[&>svg]:size-3!",
        // has-[]:pl-0 too: the badge's own `has-data-[icon=inline-start]:pl-1.5`
        // outranks plain px-0 and pushed the glyph 3px right of centre.
        !showLabel && "w-5 px-0 has-data-[icon=inline-start]:pl-0",
        style.chip,
        className
      )}
    >
      {/* data-icon is not decoration: the base-mira badge base string carries
          `has-data-[icon=inline-start]:pl-1.5`, so this gets correct optical
          padding from the primitive instead of fighting it. */}
      <Icon data-icon="inline-start" aria-hidden />
      {showLabel ? (
        <span className={style.label}>{text}</span>
      ) : (
        <span className="sr-only">{text}</span>
      )}
    </Badge>
  );
}
