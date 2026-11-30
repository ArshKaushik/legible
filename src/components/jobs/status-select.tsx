"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STATUS_STYLE, StatusBadge } from "@/components/status-badge";
import {
  STATUSES,
  statusIsOpen,
  statusLabel,
  UNTOUCHED_LABEL,
  type JobStatus,
} from "@/lib/statuses";
import { useSetStatus, useStatus } from "@/lib/use-status-store";
import { cn } from "@/lib/utils";

/**
 * The status picker — and the one place the ten-glyph vocabulary is actually
 * taught, because it is the only place icon and label are guaranteed
 * adjacent. The table then uses the glyph bare.
 *
 * Reads its OWN record from the store rather than taking `status` as a prop,
 * per the master plan's boundary rule: a prop would make every consumer
 * re-render on any status change, and this control exists in a sheet that
 * also holds a 19-row audit view.
 *
 * `""` is the untouched sentinel, not `null` — the same convention
 * `filter-bar.tsx` already uses for "any", since Base UI's `Select` wants a
 * string value. It is mapped back to a real `null` on write, because the
 * reducer distinguishes "no status" (delete the field) from any status.
 */

const UNTOUCHED = "";

/**
 * Split on `statusIsOpen`, which is exactly what `hide actioned` filters on —
 * so the group headings are not decoration, they name the semantics of that
 * checkbox. Untouched sits in "Needs you" because `statusIsOpen(null)` is
 * true: an un-triaged role is still owed something (see `statuses.ts`).
 */
// Through `statusIsOpen`, not the raw `open` field: that is the exact
// predicate `rowPasses` uses for `hide actioned`, so the two cannot drift
// into disagreeing about which group a status belongs to.
const NEEDS_YOU = STATUSES.map((s) => s.v).filter((v) => statusIsOpen(v));
const ACTIONED = STATUSES.map((s) => s.v).filter((v) => !statusIsOpen(v));

function Item({ value }: { value: JobStatus | typeof UNTOUCHED }) {
  const key = value === UNTOUCHED ? "none" : value;
  const Icon = STATUS_STYLE[key].icon;
  const label = value === UNTOUCHED ? UNTOUCHED_LABEL : statusLabel(value);
  return (
    <SelectItem value={value}>
      {/* A bare icon + label, NOT a nested StatusBadge: a SelectItem is
          already a row with `focus:bg-accent`, so a solid `default` chip
          inside a highlighted row double-encodes, and `bg-primary` fights
          `bg-accent`. Only the trigger renders the real badge. */}
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span>{label}</span>
    </SelectItem>
  );
}

export function StatusSelect({
  id,
  className,
  variant = "field",
}: {
  /** The stable `{ats}_{job_id}` — the id that fixed the 44 collision groups. */
  id: string;
  className?: string;
  /**
   * `cell`: the Open roles table's Status column (2026-11-26). Reads as
   * plain text until hovered, when the border and chevron appear, so the
   * status changes in place without opening the panel. Out of the tab
   * order: the keyboard path is the row's Enter → panel → this picker, and
   * 40 extra tab stops would break the table's one-stop roving focus.
   */
  variant?: "field" | "cell";
}) {
  const cell = variant === "cell";
  const record = useStatus(id);
  const { setStatus, pending } = useSetStatus();
  const current = record?.status ?? UNTOUCHED;

  return (
    <Select
      value={current}
      onValueChange={(next) => {
        const value = next as JobStatus | typeof UNTOUCHED;
        // The `applied` date stamp is NOT done here. `patch.ts` already
        // stamps it on the transition to `applied` when none exists, and
        // that same reducer runs for the optimistic pass — re-implementing
        // it in the UI is exactly how the two would drift.
        setStatus(id, value === UNTOUCHED ? null : value);
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={cell ? "Change status" : "Status"}
        tabIndex={cell ? -1 : undefined}
        // A write is one fsync pair behind a lock; disabling for that window
        // is honest rather than letting a second click queue a third state.
        disabled={pending}
        className={cn(
          cell
            ? [
                "-ml-2 h-7 border-transparent bg-transparent shadow-none dark:bg-transparent",
                "hover:border-input hover:bg-input/20 data-popup-open:border-input",
                "[&>svg:last-child]:opacity-0 hover:[&>svg:last-child]:opacity-100 data-popup-open:[&>svg:last-child]:opacity-100",
              ]
            : "min-w-44",
          pending && "opacity-70",
          className
        )}
      >
        <SelectValue>
          {(value) =>
            cell && !value ? (
              // Matches the panel's wording; quiet, so set statuses stand out.
              <span className="text-muted-foreground">{UNTOUCHED_LABEL}</span>
            ) : (
              <StatusBadge status={(value as string) || null} />
            )
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Needs you</SelectLabel>
          <Item value={UNTOUCHED} />
          {NEEDS_YOU.map((v) => (
            <Item key={v} value={v} />
          ))}
        </SelectGroup>
        <SelectGroup>
          <SelectLabel>Actioned</SelectLabel>
          {ACTIONED.map((v) => (
            <Item key={v} value={v} />
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
