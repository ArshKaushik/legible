import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Priority 1-5, rendered once per row of the board.
 *
 * Badge is the wrong primitive here: getting 20x20 out of `h-5 w-fit
 * rounded-full px-2` means overriding the three classes that make it a badge,
 * and it drags `overflow-hidden transition-all focus-visible:ring-[3px]` into
 * every cell. Semantically this is a rank, not a label — the digit IS the
 * value.
 *
 * The ramp is PRESENCE, not hue: solid -> tint+ring -> flat+ring -> ring only
 * -> nothing. Ink budget tracks the priority distribution inversely, so P1
 * reads as scarce while P2+P3 -- two thirds of rows -- would be a
 * column-shaped smudge if filled. The live counts are on /system, which
 * derives them from the harvest rather than restating them; a figure written
 * here would be wrong the next time `pnpm refresh` runs.
 *
 * Every filled rank is an alpha step of ONE token (--primary), never a mix of
 * --primary tints and --muted. That matters because --primary inverts between
 * modes while --muted does not, so a two-mechanism ramp cannot stay
 * proportional across a mode flip. Measured in sRGB (compositing is sRGB, not
 * perceptual):
 *
 *            rank1  rank2  rank3  rank4     2v3 gap   3v4 gap
 *   before   solid   49     42     10          7        32     <- dark, collapsed
 *   after    solid   54     32     10         22        22     <- dark
 *   after    solid  214    235    255         20        20     <- light
 *
 * One mechanism makes the ramp monotonic by construction in both modes and
 * removes the need for any dark: override.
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
        2: "bg-primary/20 text-foreground ring-1 ring-primary/25 ring-inset",
        3: "bg-primary/10 text-foreground ring-1 ring-border ring-inset",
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
