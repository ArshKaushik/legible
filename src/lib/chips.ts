import { cva, type VariantProps } from "class-variance-authority";

/**
 * Chip variants. Every treatment is keyed to a token in globals.css — no
 * component declares a colour. The originals hand-wrote these as ~180 lines
 * of CSS across nine `.stat.*` and five `.pri.p*` rules.
 */

export const statusChip = cva(
  "inline-flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-micro whitespace-nowrap",
  {
    variants: {
      status: {
        none: "border-transparent text-ink-2",
        "save-later": "border-dashed border-rule-2 bg-transparent text-ink-2",
        interested: "border-rule bg-plane text-ink",
        // Deliberately the loudest chip in the table: referrals are 30-50%
        // of US hires against roughly 1% for cold applications, so this
        // queue should be visible from across the screen.
        "reach-out": "border-cap bg-cap text-paper font-medium",
        applied: "border-ink bg-ink text-paper",
        screening: "border-leg bg-leg text-paper",
        onsite: "border-leg bg-leg text-paper",
        offer: "border-ok bg-ok text-paper font-medium",
        rejected: "border-rule bg-transparent text-ink-2 line-through opacity-60",
        dropped: "border-rule bg-transparent text-ink-2 line-through opacity-60",
      },
    },
    defaultVariants: { status: "none" },
  }
);
export type StatusChipVariants = VariantProps<typeof statusChip>;

export const priorityChip = cva(
  "inline-flex h-5 w-5 items-center justify-center rounded-xs text-micro font-medium tabular-nums",
  {
    variants: {
      pri: {
        1: "bg-ink text-paper",
        2: "bg-leg-wash text-ink ring-1 ring-leg/30",
        3: "bg-plane text-ink-2 ring-1 ring-rule",
        4: "bg-transparent text-ink-2 ring-1 ring-rule",
        5: "bg-transparent text-ink-2 ring-1 ring-rule opacity-60",
      },
    },
    defaultVariants: { pri: 3 },
  }
);

export const frictionTag = cva(
  "inline-flex items-center rounded-sm px-1.5 py-0.5 text-micro whitespace-nowrap",
  {
    variants: {
      fric: {
        low: "bg-plane text-ink-2",
        medium: "bg-cap-wash text-ink",
        high: "bg-cap text-paper",
      },
    },
    defaultVariants: { fric: "low" },
  }
);

export const liveTag = cva(
  "inline-flex items-center rounded-sm px-1.5 py-0.5 text-micro whitespace-nowrap",
  {
    variants: {
      live: {
        live: "bg-ok-wash text-ink",
        closed: "bg-transparent text-ink-2 line-through",
        unverified: "bg-plane text-ink-2",
      },
    },
    defaultVariants: { live: "live" },
  }
);
