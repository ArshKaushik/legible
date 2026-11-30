"use client";

import type { ReactNode } from "react";
import { ChevronDown, Search, X } from "lucide-react";

import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ARCHETYPE_CODES, archetypeLabel } from "@/lib/archetypes";
import { defaultFilters, buildFilterParsers, FILTER_LABELS, POSTING_ALL } from "@/lib/filters";
import { HIDDEN_BY_ACTIONED, KEPT_BY_ACTIONED } from "@/lib/statuses";
import { filterOptionLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { Facets } from "@/lib/job";
import { useJobFilters } from "./use-job-filters";

/**
 * One row of compact filter buttons (2026-11-26, the user's design). Each
 * shows only its name until set ("Family"), then its name and value
 * ("Seniority: Mid") with a × to clear it, so the bar went from two rows of
 * label-above-dropdown (about 110px) to one or two rows of 28px buttons.
 * Search lost its label for a magnifying glass. Fit, Comp and Hide actioned
 * are buttons too, so nothing breaks the row; the count and Reset moved to
 * the sort line (`active-filters.tsx`), since the buttons already show what
 * is set.
 *
 * Originally: sixteen controls (the spec's own table lists fifteen and omits `fresh` —
 * see the correction on `phase-5b.md`): free text, ten categorical selects,
 * a "posted within" select the prototype had and the spec's table dropped,
 * a slider, a comp floor select, a checkbox, and reset.
 *
 * Reads its own state from nuqs (`useJobFilters`) rather than taking props,
 * so a keystroke in the search box does not re-render the ten selects that
 * read everything BUT `q` — each control only re-renders when the slice of
 * `filters` it actually displays changes, because they all come from the
 * same `[filters, setFilters]` pair returned by one hook call rather than
 * being threaded down through a parent that re-renders on every change.
 */

const WORKPLACE = ["remote", "hybrid", "onsite"];
const AI_FACING = ["yes", "no"];
/** Ported from the prototype's own preset list (`jobs.html` — `sel("posted", "fresh", …)`). */
const FRESH_PRESETS = ["7", "30", "90"];
const COMP_PRESETS: [string, string][] = [
  ["0", "Any"],
  ["120000", "$120K"],
  ["150000", "$150K"],
  ["180000", "$180K"],
  ["220000", "$220K"],
];

/** Shared look: quiet and dashed while unset, solid with the value once set. */
function chipClass(set: boolean) {
  return cn(
    "inline-flex h-7 items-center rounded-md border text-xs transition-colors",
    set
      ? "bg-muted/50 text-foreground"
      : "border-dashed text-muted-foreground hover:text-foreground hover:border-solid"
  );
}

/** The × on a set chip. A sibling of the trigger, never inside it: a button
 *  in a button is invalid and swallows the click. */
function ClearButton({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      aria-label={`Clear ${label}`}
      onClick={onClear}
      className="text-muted-foreground hover:text-foreground focus-visible:ring-ring mr-1 rounded-sm p-0.5 focus-visible:ring-2 focus-visible:outline-none"
    >
      <X className="size-3" aria-hidden />
    </button>
  );
}

/** What a set chip reads: the name quiet, the value in full. */
function ChipText({ label, value, sep = ":" }: { label: string; value: ReactNode; sep?: string }) {
  return (
    <>
      <span className="text-muted-foreground">
        {label}
        {sep}
      </span>
      <span className="truncate">{value}</span>
    </>
  );
}

const TRIGGER =
  "h-7 gap-1 border-0 bg-transparent px-2 text-xs shadow-none dark:bg-transparent dark:hover:bg-transparent focus-visible:ring-2";

/**
 * A dropdown filter as one button. `unset` is the value that means "no
 * filter" ("" for most, "0" for Posted and Comp); clearing returns to it.
 * The trigger's accessible name is the filter's name, so a screen reader
 * hears "Family, combo box, Product design".
 */
function FilterChip({
  label,
  value,
  options,
  onChange,
  labelFor,
  field,
  unset = "",
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
  labelFor?: (v: string) => string;
  /** The filter key, for its shared display labels (`@/lib/labels`). */
  field?: string;
  unset?: string;
}) {
  const show = labelFor ?? ((v: string) => (field ? filterOptionLabel(field, v) : v));
  const set = value !== unset;
  // `items` is what Base UI's trigger reads to show a LABEL for the chosen
  // value; without it the trigger prints the raw code (`product`, `ashby`).
  const items: Record<string, string> = { [unset]: "Any" };
  for (const o of options) items[o] = show(o);
  return (
    <span className={chipClass(set)}>
      <Select items={items} value={value} onValueChange={(v) => onChange(v as string)}>
        <SelectTrigger
          aria-label={label}
          size="sm"
          className={cn(TRIGGER, set && "[&>svg:last-child]:hidden")}
        >
          <SelectValue>
            {(v) => (v !== unset ? <ChipText label={label} value={show(v as string)} /> : label)}
          </SelectValue>
        </SelectTrigger>
        {/* The stock popup is exactly the trigger's width; a chip is narrow,
            so long options ("A — …" archetypes) were cut off. Size to the
            options instead, never narrower than the chip. */}
        <SelectContent className="w-auto min-w-(--anchor-width)">
          <SelectItem value={unset}>Any</SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {show(o)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {set ? <ClearButton label={label} onClear={() => onChange(unset)} /> : null}
    </span>
  );
}

export function FilterBar({ facets }: { facets: Facets }) {
  const [filters, setFilters] = useJobFilters(facets);
  const defaults = defaultFilters(buildFilterParsers(facets));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="w-56">
        <InputGroupAddon>
          <Search aria-hidden />
        </InputGroupAddon>
        {/* No visible label: the magnifying glass says what this is. The
            accessible name stays, and "/" still jumps here. */}
        <InputGroupInput
          id="job-search"
          type="search"
          aria-label="Search"
          placeholder="Title, company, description"
          className="text-xs"
          value={filters.q}
          onChange={(e) => setFilters({ q: e.target.value })}
        />
      </InputGroup>

      <FilterChip
        label={FILTER_LABELS.fam}
        field="fam"
        value={filters.fam}
        options={facets.fam ?? []}
        onChange={(v) => setFilters({ fam: v })}
      />
      <FilterChip
        label={FILTER_LABELS.arch}
        value={filters.arch}
        options={ARCHETYPE_CODES}
        labelFor={(code) => `${code} — ${archetypeLabel(code)}`}
        onChange={(v) => setFilters({ arch: v })}
      />
      <FilterChip
        label={FILTER_LABELS.sen}
        field="sen"
        value={filters.sen}
        options={facets.sen ?? []}
        onChange={(v) => setFilters({ sen: v })}
      />
      <FilterChip
        label={FILTER_LABELS.plat}
        field="plat"
        value={filters.plat}
        options={facets.plat ?? []}
        onChange={(v) => setFilters({ plat: v })}
      />
      <FilterChip
        label={FILTER_LABELS.fric}
        field="fric"
        value={filters.fric}
        options={facets.fric ?? []}
        onChange={(v) => setFilters({ fric: v })}
      />
      <FilterChip
        label={FILTER_LABELS.kind}
        field="kind"
        value={filters.kind}
        options={facets.kind ?? []}
        onChange={(v) => setFilters({ kind: v })}
      />
      <FilterChip
        label={FILTER_LABELS.spons}
        field="spons"
        value={filters.spons}
        options={facets.spons ?? []}
        onChange={(v) => setFilters({ spons: v })}
      />
      <FilterChip
        label={FILTER_LABELS.ai}
        field="ai"
        value={filters.ai}
        options={AI_FACING}
        onChange={(v) => setFilters({ ai: v })}
      />
      {/* `wp` — the workplace control the prototype evaluated in `pass()` but
          never actually exposed a select for (bug #9). */}
      <FilterChip
        label={FILTER_LABELS.wp}
        field="wp"
        value={filters.wp}
        options={WORKPLACE}
        onChange={(v) => setFilters({ wp: v })}
      />
      <FilterChip
        label={FILTER_LABELS.live}
        field="live"
        value={filters.live}
        unset={POSTING_ALL}
        options={facets.live ?? []}
        onChange={(v) => setFilters({ live: v })}
      />
      <FilterChip
        label={FILTER_LABELS.fresh}
        value={String(filters.fresh)}
        unset="0"
        options={FRESH_PRESETS}
        labelFor={(o) => `Last ${o} days`}
        onChange={(v) => setFilters({ fresh: v === "0" ? defaults.fresh : Number(v) })}
      />

      {/* Fit: a button whose popover holds the slider. "Fit ≥ 60" by default;
          × takes it to 0, which is no threshold. */}
      <span className={chipClass(filters.fit > 0)}>
        <Popover>
          <PopoverTrigger
            aria-label={`Minimum fit: ${filters.fit}`}
            className={cn(
              TRIGGER,
              "focus-visible:ring-ring inline-flex items-center rounded-md outline-none"
            )}
          >
            {filters.fit > 0 ? <ChipText label="Fit" sep="" value={`≥ ${filters.fit}`} /> : "Fit"}
            {filters.fit > 0 ? null : <ChevronDown className="size-3.5 opacity-60" aria-hidden />}
          </PopoverTrigger>
          <PopoverContent align="start" className="w-56">
            <div className="flex flex-col gap-3">
              <span className="text-xs tabular-nums">Fit at least {filters.fit}</span>
              <Slider
                // Base UI's `Slider.Root` forwards `aria-label` to the actual
                // `<input type="range">` its `Thumb` renders.
                aria-label="Minimum fit score"
                value={[filters.fit]}
                min={0}
                max={95}
                step={5}
                // The stock wrapper types `onValueChange` as a union; passing
                // an array to `value` guarantees an array back at runtime.
                onValueChange={(v) => setFilters({ fit: Array.isArray(v) ? v[0] : v })}
              />
            </div>
          </PopoverContent>
        </Popover>
        {filters.fit > 0 ? <ClearButton label="Fit" onClear={() => setFilters({ fit: 0 })} /> : null}
      </span>

      <FilterChip
        label={FILTER_LABELS.comp}
        value={String(filters.comp)}
        unset="0"
        options={COMP_PRESETS.filter(([v]) => v !== "0").map(([v]) => v)}
        labelFor={(v) => `${Object.fromEntries(COMP_PRESETS)[v]}+`}
        onChange={(v) => setFilters({ comp: Number(v) })}
      />

      <Tooltip>
        <TooltipTrigger
          render={
            <button
              type="button"
              aria-pressed={filters.hideDone}
              onClick={() => setFilters({ hideDone: !filters.hideDone })}
              className={cn(
                chipClass(filters.hideDone),
                "focus-visible:ring-ring px-2 outline-none focus-visible:ring-2"
              )}
            />
          }
        >
          Hide actioned
        </TooltipTrigger>
        <TooltipContent className="max-w-64">
          Hides {HIDDEN_BY_ACTIONED.join(", ")}. Keeps {KEPT_BY_ACTIONED.join(", ")}.
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
