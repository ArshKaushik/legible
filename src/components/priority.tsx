import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Priority 1-5, rendered 860 times.
 *
 * Badge is the wrong primitive here: getting 20x20 out of `h-5 w-fit
 * rounded-full px-2` means overriding the three classes that make it a badge,
 * and it drags `overflow-hidden transition-all focus-visible:ring-[3px]` into
 * every cell. Semantically this is a rank, not a label — the digit IS the
 * value.
 *
 * The ramp is PRESENCE, not hue: solid -> tint+ring -> flat+ring -> ring only
 * -> nothing. Ink budget tracks the distribution inversely (80/303/282/129/66),
 * so P1 at 9% of rows reads as scarce, while P2+P3 at 68% would be a
 * column-shaped smudge if filled.
 *
 * ring-inset is mandatory: a non-inset ring draws OUTSIDE the box, making
 * size-5 optically 22px and feeding row-height calculation, so the column
 * would jitter when you sort.
 */
const priorityCell = cva(
  "inline-flex size-5 shrink-0 items-center justify-center rounded-sm text-[0.625rem] font-medium tabular-nums",
  {
    variants: {
      pri: {
        1: "bg-primary text-primary-foreground forced-colors:border forced-colors:border-[CanvasText]",
        2: "bg-primary/12 text-foreground ring-1 ring-primary/25 ring-inset",
        3: "bg-muted text-foreground ring-1 ring-border ring-inset",
        4: "text-muted-foreground ring-1 ring-border ring-inset",
        5: "text-muted-foreground/70 contrast-more:text-muted-foreground",
      },
    },
    defaultVariants: { pri: 3 },
  }
);

type Pri = NonNullable<VariantProps<typeof priorityCell>["pri"]>;

export function PriorityCell({
  pri,
  className,
}: {
  pri: number;
  className?: string;
}) {
  const level = (Math.min(5, Math.max(1, Math.round(pri))) as Pri) ?? 3;
  return (
    <span
      className={cn(priorityCell({ pri: level }), className)}
      title={level === 1 ? "priority 1 of 5 — act now" : undefined}
    >
      {level}
    </span>
  );
}

export { priorityCell };
