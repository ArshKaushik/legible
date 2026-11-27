"use client";

import { Inbox, SearchX } from "lucide-react";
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
 * The count and Reset, on the sort line. The active-filter chips that sat
 * here were removed on 2026-11-26: the filter buttons now show their own
 * values ("Seniority: Mid"), so a second row repeating them only cost
 * height.
 *
 * `count` is a prop, passed down from `JobsView`'s own
 * `table.getRowModel().rows.length`, so it can never disagree with what the
 * table actually renders.
 */
export function ActiveFilters({
  filters,
  defaults,
  count,
  total,
  onReset,
}: {
  filters: Filters;
  defaults: Filters;
  /** `table.getRowModel().rows.length` — see the module doc for why. */
  count: number;
  /** The unfiltered harvest total — never recomputed here. */
  total: number;
  onReset: () => void;
}) {
  const changed = describeActiveFilters(filters, defaults).length > 0;
  return (
    <div className="flex items-center gap-2 text-xs">
      {changed ? (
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
      <span className="text-muted-foreground tabular-nums">
        {count.toLocaleString("en-US")} of {plural(total, "role", "roles")}
      </span>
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
