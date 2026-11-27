"use client";

import { Inbox, SearchX, X } from "lucide-react";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Button } from "@/components/ui/button";
import { describeActiveFilters, type Filters } from "@/lib/filters";
import { plural } from "@/lib/labels";

/**
 * The count, the active-filter chips, and the empty state — the three
 * things 5c adds on top of 5b's controls.
 *
 * Deliberately not a separate `useJobFilters()` subscriber: `count` is a
 * prop, passed down from `JobsView`'s own `table.getRowModel().rows.length`,
 * so it is written "from inside the table draw" per the spec and can never
 * disagree with what is actually rendered. A component that recomputed the
 * count itself from `filters` alone could drift from the table if the two
 * ever read a different notion of "passes" — this way there is only one.
 */
export function ActiveFilters({
  filters,
  defaults,
  count,
  total,
  onClear,
  onReset,
}: {
  filters: Filters;
  defaults: Filters;
  /** `table.getRowModel().rows.length` — see the module doc for why. */
  count: number;
  /** The unfiltered harvest total, e.g. 841 — never recomputed here. */
  total: number;
  onClear: (key: keyof Filters) => void;
  onReset: () => void;
}) {
  const active = describeActiveFilters(filters, defaults);

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <span className="text-muted-foreground tabular-nums">
        {count.toLocaleString("en-US")} of {plural(total, "role", "roles")}
      </span>
      {active.map((f) => (
        <span
          key={f.key}
          className="bg-muted/40 inline-flex items-center gap-1 rounded-md border px-2 py-0.5"
        >
          <span>
            {f.label}
            {f.display ? `: ${f.display}` : ""}
          </span>
          <button
            type="button"
            aria-label={`Remove ${f.label} filter`}
            onClick={() => onClear(f.key)}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <X className="size-3" aria-hidden />
          </button>
        </span>
      ))}
      {active.length > 0 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs"
          onClick={onReset}
        >
          Reset filters
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Not hypothetical: the `fit ≥ 60` default alone excludes 240 of 841 rows,
 * so a couple more filters trivially reaches zero (`fam: research, fit: 95`
 * is 0 of 841 right now). Names which filters are active rather than a bare
 * "no results", and the reset button is the same `onReset` the chip row
 * uses — one mechanism, not two.
 */
export function EmptyFilterState({
  filters,
  defaults,
  onReset,
}: {
  filters: Filters;
  defaults: Filters;
  onReset: () => void;
}) {
  const active = describeActiveFilters(filters, defaults);

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <SearchX />
        </EmptyMedia>
        <EmptyTitle>No roles match these filters</EmptyTitle>
        <EmptyDescription>
          {active.length > 0
            ? `Active: ${active.map((f) => `${f.label}${f.display ? `: ${f.display}` : ""}`).join(", ")}.`
            : "Every role has been filtered out."}
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button type="button" variant="outline" size="sm" onClick={onReset}>
          Reset filters
        </Button>
      </EmptyContent>
    </Empty>
  );
}

/**
 * The board with no roles at all, which is not the same as every role being
 * filtered out: "No roles match these filters" would send someone hunting
 * for a filter that is not there (break-ui #6).
 */
export function NoRolesState() {
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Inbox />
        </EmptyMedia>
        <EmptyTitle>No roles yet</EmptyTitle>
        <EmptyDescription>
          The harvest is empty. Use Refresh jobs at the bottom of the sidebar to fetch them.
        </EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
