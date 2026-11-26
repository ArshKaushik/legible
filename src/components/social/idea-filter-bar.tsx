"use client";

import { useId } from "react";
import { Button } from "@/components/ui/button";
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
import type { Pillar } from "@/lib/social";
import { defaultIdeaFilters, buildIdeaFilterParsers } from "@/lib/social-filters";
import { useIdeaFilters } from "./use-idea-filters";

const PLATFORMS = ["linkedin", "x"];
/** `['0','any'], ['20','20 min'], …` — the prototype's own preset list (`social.html:1006–1008`). */
const MIN_PRESETS: [string, string][] = [
  ["20", "20 min"],
  ["30", "30 min"],
  ["45", "45 min"],
];

const PLATFORM_LABEL: Record<string, string> = { linkedin: "LinkedIn", x: "X" };

function FilterSelect({
  id,
  label,
  value,
  options,
  labelFor,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly string[];
  labelFor?: (v: string) => string;
  onChange: (v: string) => void;
}) {
  const show = labelFor ?? ((v: string) => v);
  // `items` lets the trigger show the label, not the raw code (as on /jobs).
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

export function IdeaFilterBar({
  pillars,
  onAddIdea,
}: {
  pillars: Record<string, Pillar>;
  onAddIdea: () => void;
}) {
  const pillarKeys = Object.keys(pillars);
  const [filters, setFilters] = useIdeaFilters(pillarKeys);
  const defaults = defaultIdeaFilters(buildIdeaFilterParsers(pillarKeys));

  const searchId = useId();
  const pillarId = useId();
  const platId = useId();
  const minsId = useId();

  return (
    <div className="flex flex-wrap items-end gap-3 border-b pb-3">
      <div className="flex flex-col gap-1">
        <Label htmlFor={searchId} className="text-muted-foreground text-xs">
          Search
        </Label>
        <Input
          id={searchId}
          type="search"
          placeholder="Ideas and drafts"
          className="h-7 w-48 text-xs"
          value={filters.q}
          onChange={(e) => setFilters({ q: e.target.value })}
        />
      </div>

      <FilterSelect
        id={pillarId}
        label="Pillar"
        value={filters.pillar}
        options={pillarKeys}
        labelFor={(p) => pillars[p]?.name ?? p}
        onChange={(v) => setFilters({ pillar: v })}
      />
      <FilterSelect
        id={platId}
        label="Platform"
        value={filters.plat}
        options={PLATFORMS}
        labelFor={(p) => PLATFORM_LABEL[p] ?? p}
        onChange={(v) => setFilters({ plat: v })}
      />
      <FilterSelect
        id={minsId}
        label="Under"
        value={filters.mins === 0 ? "" : String(filters.mins)}
        options={MIN_PRESETS.map(([v]) => v)}
        labelFor={(v) => MIN_PRESETS.find(([value]) => value === v)?.[1] ?? v}
        onChange={(v) => setFilters({ mins: v === "" ? defaults.mins : Number(v) })}
      />

      <Label className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs">
        <Checkbox
          checked={filters.repeat}
          onCheckedChange={(checked) => setFilters({ repeat: checked === true })}
        />
        Repeatable only
      </Label>
      <Label className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs">
        <Checkbox
          checked={filters.hideDone}
          onCheckedChange={(checked) => setFilters({ hideDone: checked === true })}
        />
        Hide posted
      </Label>

      <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={onAddIdea}>
        Add your own idea
      </Button>
    </div>
  );
}
