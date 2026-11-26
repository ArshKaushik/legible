"use client";

import { useId } from "react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ARCHETYPE_CODES, archetypeLabel } from "@/lib/archetypes";
import { defaultFilters, buildFilterParsers, FILTER_LABELS } from "@/lib/filters";
import { HIDDEN_BY_ACTIONED, KEPT_BY_ACTIONED } from "@/lib/statuses";
import { filterOptionLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { Facets } from "@/lib/job";
import { useJobFilters } from "./use-job-filters";

/**
 * Sixteen controls (the spec's own table lists fifteen and omits `fresh` —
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

function FilterSelect({
  label,
  value,
  options,
  onChange,
  labelFor,
  field,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
  labelFor?: (v: string) => string;
  /** The filter key, for its shared display labels (`@/lib/labels`). */
  field?: string;
}) {
  // Was a bare `<span>` — visually a label, but with no `for`/`id` (or
  // `aria-label`) connecting it to the control. Axe caught this as a
  // CRITICAL finding across all twelve selects in this bar: every one had
  // no accessible name at all, meaning a screen reader announced "combo
  // box" with nothing to say which filter it was. Same fix `job-search`'s
  // own `<Label htmlFor="job-search">` already uses, just generalised —
  // `useId()` rather than a slug of `label`, so two selects can never
  // collide on id even if a future filter reuses a word.
  const id = useId();
  const show = labelFor ?? ((v: string) => (field ? filterOptionLabel(field, v) : v));
  // `items` is what Base UI's trigger reads to show a LABEL for the chosen
  // value; without it the trigger prints the raw code (`product`, `ashby`).
  const items: Record<string, string> = { "": "Any" };
  for (const o of options) items[o] = show(o);
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-muted-foreground text-xs">
        {label}
      </Label>
      <Select items={items} value={value} onValueChange={(v) => onChange(v as string)}>
        <SelectTrigger id={id} size="sm" className="h-7 min-w-28 text-xs">
          <SelectValue placeholder="Any" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="">Any</SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {show(o)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function FilterBar({ facets }: { facets: Facets }) {
  const [filters, setFilters] = useJobFilters(facets);
  const defaults = defaultFilters(buildFilterParsers(facets));
  // Bespoke, unlike the other eleven selects (which route through
  // `FilterSelect` and generate their own id) — this one is written
  // directly here, so it needs its own id for the same `Label htmlFor` fix.
  const compSelectId = useId();

  return (
    <div className="flex flex-wrap items-end gap-3 border-b pb-4">
      <div className="flex flex-col gap-1">
        <Label htmlFor="job-search" className="text-muted-foreground text-xs">
          Search
        </Label>
        <Input
          id="job-search"
          type="search"
          placeholder="Title, company, description"
          className="h-7 w-48 text-xs"
          value={filters.q}
          onChange={(e) => setFilters({ q: e.target.value })}
        />
      </div>

      <FilterSelect
        label={FILTER_LABELS.fam}
        field="fam"
        value={filters.fam}
        options={facets.fam ?? []}
        onChange={(v) => setFilters({ fam: v })}
      />
      <FilterSelect
        label={FILTER_LABELS.arch}
        value={filters.arch}
        options={ARCHETYPE_CODES}
        labelFor={(code) => `${code} — ${archetypeLabel(code)}`}
        onChange={(v) => setFilters({ arch: v })}
      />
      <FilterSelect
        label={FILTER_LABELS.sen}
        field="sen"
        value={filters.sen}
        options={facets.sen ?? []}
        onChange={(v) => setFilters({ sen: v })}
      />
      <FilterSelect
        label={FILTER_LABELS.plat}
        field="plat"
        value={filters.plat}
        options={facets.plat ?? []}
        onChange={(v) => setFilters({ plat: v })}
      />
      <FilterSelect
        label={FILTER_LABELS.fric}
        field="fric"
        value={filters.fric}
        options={facets.fric ?? []}
        onChange={(v) => setFilters({ fric: v })}
      />
      <FilterSelect
        label={FILTER_LABELS.kind}
        field="kind"
        value={filters.kind}
        options={facets.kind ?? []}
        onChange={(v) => setFilters({ kind: v })}
      />
      <FilterSelect
        label={FILTER_LABELS.spons}
        field="spons"
        value={filters.spons}
        options={facets.spons ?? []}
        onChange={(v) => setFilters({ spons: v })}
      />
      <FilterSelect
        label={FILTER_LABELS.ai}
        field="ai"
        value={filters.ai}
        options={AI_FACING}
        onChange={(v) => setFilters({ ai: v })}
      />
      {/* `wp` — the workplace control the prototype evaluated in `pass()` but
          never actually exposed a select for (bug #9). */}
      <FilterSelect
        label={FILTER_LABELS.wp}
        field="wp"
        value={filters.wp}
        options={WORKPLACE}
        onChange={(v) => setFilters({ wp: v })}
      />
      <FilterSelect
        label={FILTER_LABELS.live}
        field="live"
        value={filters.live}
        options={facets.live ?? []}
        onChange={(v) => setFilters({ live: v })}
      />
      <FilterSelect
        label={FILTER_LABELS.fresh}
        value={filters.fresh === 0 ? "" : String(filters.fresh)}
        options={FRESH_PRESETS}
        labelFor={(o) => `Last ${o} days`}
        onChange={(v) => setFilters({ fresh: v === "" ? defaults.fresh : Number(v) })}
      />

      <div className="flex w-40 flex-col gap-1">
        <span className="text-muted-foreground text-xs tabular-nums">Fit ≥ {filters.fit}</span>
        <Slider
          // The visible span above is not enough on its own — same class of
          // finding axe caught on the selects (a label with nothing wired
          // to the control it sits above). Base UI's `Slider.Root` forwards
          // `aria-label` down to the actual `<input type="range">` its
          // `Thumb` renders, which is the element that needs the name.
          aria-label="Minimum fit score"
          value={[filters.fit]}
          min={0}
          max={95}
          step={5}
          // Sized by its `w-40` wrapper: the stock root's `data-horizontal:w-full`
          // wins over a width set here, which is what squeezed this to the
          // width of its label. `py-2` centres the 12px thumb in the 28px row.
          className="py-2"
          // The stock wrapper's `onValueChange` type is the union
          // `number | readonly number[]` regardless of what shape `value`
          // was given, since the component isn't declared generic over the
          // primitive's own `Value` parameter — so TS cannot narrow it from
          // the call site alone. At runtime, passing an ARRAY to `value`
          // guarantees Base UI reports back an array; the guard makes that
          // safe for the type checker too, without touching the stock file.
          onValueChange={(v) => setFilters({ fit: Array.isArray(v) ? v[0] : v })}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor={compSelectId} className="text-muted-foreground text-xs">
          Comp ≥
        </Label>
        <Select
          items={Object.fromEntries(COMP_PRESETS)}
          value={String(filters.comp)}
          onValueChange={(v) => setFilters({ comp: Number(v) })}
        >
          <SelectTrigger id={compSelectId} size="sm" className="h-7 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {COMP_PRESETS.map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tooltip>
        <TooltipTrigger
          render={
            <Label
              htmlFor="hide-actioned"
              className={cn(
                "flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs",
                filters.hideDone && "bg-primary text-primary-foreground border-primary"
              )}
            />
          }
        >
          <Checkbox
            id="hide-actioned"
            checked={filters.hideDone}
            onCheckedChange={(checked) => setFilters({ hideDone: checked })}
          />
          Hide actioned
        </TooltipTrigger>
        <TooltipContent className="max-w-64">
          Hides {HIDDEN_BY_ACTIONED.join(", ")}. Keeps {KEPT_BY_ACTIONED.join(", ")}.
        </TooltipContent>
      </Tooltip>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 text-xs"
        onClick={() => setFilters(null)}
      >
        Reset filters
      </Button>
    </div>
  );
}
