"use client";

import { useId, useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import {
  EMPTY_JD_FILTERS,
  filterJds,
  lbl,
  money,
  sortJds,
  uniqSorted,
  type JdFilters,
  type JdSort,
  type JdSortKey,
} from "@/lib/skill-analysis-corpus";
import type { JdRow } from "@/lib/skill-analysis";
import { seniorityLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";

/**
 * `viewCorpus` (`dashboard.html:3803–3946`) — the full 49-row corpus table,
 * with six categorical filters, a text search, a reset, and click-to-sort
 * columns. Client-side, plain `useState`, not `nuqs`: the source's own
 * filter state (`corpusF`) lives only in module memory and resets on
 * reload, and 49 rows need no URL-shareable deep link the way the 860-row
 * job board's filters do. Same local-state pattern `QueueView`'s sort
 * already established for this app's smaller "Reference" tables.
 */

const FIELD_LABELS: Record<keyof Omit<JdFilters, "q">, string> = {
  archetype: "Archetype",
  seniority: "Seniority asked",
  stage: "Stage",
  domain: "Domain",
  code: "Code expectation",
  live: "Status",
};

function FilterSelect({
  label,
  value,
  options,
  onChange,
  labelFor,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (v: string) => void;
  labelFor?: (v: string) => string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className="text-muted-foreground text-xs">
        {label}
      </Label>
      <Select value={value} onValueChange={(v) => onChange(v as string)}>
        <SelectTrigger id={id} className="min-w-32 text-xs">
          <SelectValue placeholder="All" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="">All</SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {labelFor ? labelFor(o) : o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function SortHead({
  sortKey,
  label,
  className,
  sort,
  onToggle,
}: {
  sortKey: JdSortKey;
  label: string;
  className?: string;
  sort: JdSort;
  onToggle: (key: JdSortKey) => void;
}) {
  const active = sort.key === sortKey;
  return (
    <TableHead
      className={cn("cursor-pointer select-none", className)}
      tabIndex={0}
      aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}
      onClick={() => onToggle(sortKey)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle(sortKey);
        }
      }}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {active ? (
          sort.dir === 1 ? (
            <ArrowUp className="size-3" aria-hidden />
          ) : (
            <ArrowDown className="size-3" aria-hidden />
          )
        ) : null}
      </span>
    </TableHead>
  );
}

export function CorpusTable({ jds }: { jds: JdRow[] }) {
  const [filters, setFilters] = useState<JdFilters>(EMPTY_JD_FILTERS);
  const [sort, setSort] = useState<JdSort>({ key: "company", dir: 1 });

  const options = useMemo(
    () => ({
      archetype: uniqSorted(jds, "archetype"),
      seniority: uniqSorted(jds, "seniority"),
      stage: uniqSorted(jds, "stage"),
      domain: uniqSorted(jds, "domain"),
      code: uniqSorted(jds, "code"),
      live: uniqSorted(jds, "live"),
    }),
    [jds]
  );

  const rows = useMemo(() => sortJds(filterJds(jds, filters), sort), [jds, filters, sort]);

  const setField = (field: keyof JdFilters) => (value: string) =>
    setFilters((f) => ({ ...f, [field]: value }));

  const toggleSort = (key: JdSortKey) => {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === 1 ? -1 : 1 }
        // The source defaults a newly-selected `comp` sort to descending —
        // the highest bands lead — and every other column to ascending
        // (`dashboard.html:3901`).
        : { key, dir: key === "comp" ? -1 : 1 }
    );
  };

  const isReset =
    Object.entries(filters).every(([k, v]) => (k === "q" ? v === "" : v === "")) &&
    sort.key === "company" &&
    sort.dir === 1;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <FilterSelect
          label={FIELD_LABELS.archetype}
          value={filters.archetype}
          options={options.archetype}
          onChange={setField("archetype")}
        />
        <FilterSelect
          label={FIELD_LABELS.seniority}
          value={filters.seniority}
          options={options.seniority}
          onChange={setField("seniority")}
          labelFor={(v) => seniorityLabel(v) ?? v}
        />
        <FilterSelect
          label={FIELD_LABELS.stage}
          value={filters.stage}
          options={options.stage}
          onChange={setField("stage")}
          labelFor={(v) => lbl("stage", v)}
        />
        <FilterSelect
          label={FIELD_LABELS.domain}
          value={filters.domain}
          options={options.domain}
          onChange={setField("domain")}
          labelFor={(v) => lbl("domain", v)}
        />
        <FilterSelect
          label={FIELD_LABELS.code}
          value={filters.code}
          options={options.code}
          onChange={setField("code")}
          labelFor={(v) => lbl("code", v)}
        />
        <FilterSelect
          label={FIELD_LABELS.live}
          value={filters.live}
          options={options.live}
          onChange={setField("live")}
          labelFor={(v) => lbl("live", v)}
        />
        <div className="flex flex-col gap-1">
          <Label htmlFor="corpus-search" className="text-muted-foreground text-xs">
            Search
          </Label>
          <Input
            id="corpus-search"
            type="search"
            placeholder="Company or role"
            value={filters.q}
            onChange={(e) => setField("q")(e.target.value)}
            className="h-7 w-40 text-xs"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          disabled={isReset}
          onClick={() => {
            setFilters(EMPTY_JD_FILTERS);
            setSort({ key: "company", dir: 1 });
          }}
        >
          Clear filters
        </Button>
      </div>

      <p className="text-muted-foreground mb-2 text-sm">
        Showing {rows.length} of {jds.length} {jds.length === 1 ? "record" : "records"}
        {rows.length ? "" : ". Nothing matches. Widen a filter."}
      </p>

      {/* Seniority and Code hide below `xl` (1280px), not the app's usual
          `lg` (1024px): at exactly 1024 — one of the two standard desktop
          widths this app checks — `lg:table-cell` is already SHOWING (the
          breakpoint means "visible at or above"), which left this 9-column
          table 121px wider than its container, scrolling rather than
          fitting. `xl` is the first breakpoint that is actually hidden at
          1024px. Company, Role, Arch, Stage, Domain, Comp band and Status
          stay visible throughout — Seniority and Code are the two columns
          this table can most afford to lose at the narrower width. */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <SortHead sortKey="company" label="Company" sort={sort} onToggle={toggleSort} />
              <TableHead>Role</TableHead>
              <SortHead
                sortKey="archetype"
                label="Arch"
                className="text-right"
                sort={sort}
                onToggle={toggleSort}
              />
              <SortHead
                sortKey="seniority"
                label="Seniority"
                className="hidden xl:table-cell"
                sort={sort}
                onToggle={toggleSort}
              />
              <SortHead sortKey="stage" label="Stage" sort={sort} onToggle={toggleSort} />
              <SortHead sortKey="domain" label="Domain" sort={sort} onToggle={toggleSort} />
              <TableHead className="hidden xl:table-cell">Code</TableHead>
              <SortHead
                sortKey="comp"
                label="Comp band"
                className="text-right"
                sort={sort}
                onToggle={toggleSort}
              />
              <TableHead className="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((j) => (
              <TableRow key={`${j.company}-${j.role}`}>
                <TableCell className="font-medium whitespace-normal">
                  {j.url ? (
                    <a
                      href={j.url}
                      target="_blank"
                      rel="noopener"
                      className="underline underline-offset-2 hover:no-underline"
                    >
                      {j.company}
                    </a>
                  ) : (
                    j.company
                  )}
                </TableCell>
                <TableCell className="whitespace-normal">{j.role}</TableCell>
                <TableCell className="text-right tabular-nums">{j.archetype}</TableCell>
                <TableCell className="text-muted-foreground hidden whitespace-normal xl:table-cell">
                  {seniorityLabel(j.seniority)}
                  {j.yoe != null ? `, ${j.yoe} yrs` : ""}
                </TableCell>
                <TableCell className="text-muted-foreground whitespace-normal">
                  {lbl("stage", j.stage)}
                </TableCell>
                <TableCell className="text-muted-foreground whitespace-normal">
                  {lbl("domain", j.domain)}
                </TableCell>
                <TableCell className="text-muted-foreground hidden whitespace-normal xl:table-cell">
                  {lbl("code", j.code)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {money(j.comp_low, j.comp_high)}
                </TableCell>
                <TableCell className="text-right">
                  <span className={cn(j.live !== "matched" && "text-muted-foreground")}>
                    {lbl("live", j.live)}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
