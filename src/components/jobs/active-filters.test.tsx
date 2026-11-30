// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Facets } from "@/lib/job";
import { buildFilterParsers, defaultFilters } from "@/lib/filters";
import { ActiveFilters, EmptyFilterState } from "./active-filters";

/**
 * Render-only assertions on `ActiveFilters`/`EmptyFilterState` in isolation,
 * plus one interactive test per chip/reset. Not the full `JobsView`
 * integration — that would need real jobs/facets fixtures and the whole
 * table; the "count of 620" invariant against the real harvest already
 * lives in `filters.test.ts`, and `describeActiveFilters`'s own logic is
 * covered there too. This file is what `ActiveFilters` DOES with that data:
 * renders chips, wires `onClear`/`onReset`, and (for `EmptyFilterState`)
 * names the active filters in the copy.
 */

afterEach(() => cleanup());

const FACETS: Facets = {
  fam: ["product", "research"],
  arch: ["A", "D"],
  sen: ["mid"],
  plat: ["greenhouse"],
  fric: ["low"],
  live: ["live"],
  kind: ["full-time"],
  spons: ["unstated"],
};
const DEFAULTS = defaultFilters(buildFilterParsers(FACETS));

function renderAdapted(children: React.ReactElement) {
  return render(
    <NuqsTestingAdapter hasMemory>{children}</NuqsTestingAdapter>
  );
}

describe("ActiveFilters", () => {
  // The chip row is gone (2026-11-26): the filter buttons show their own
  // values. What is left is the count and Reset.
  it("shows the count against the total, and no Reset at the defaults", () => {
    renderAdapted(
      <ActiveFilters filters={DEFAULTS} defaults={DEFAULTS} count={600} total={841} onReset={() => {}} />
    );
    expect(screen.getByText("600 of 841 roles")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reset filters/i })).not.toBeInTheDocument();
  });

  it("no longer repeats the active filters as chips", () => {
    const filters = { ...DEFAULTS, fam: "research", fit: 95 };
    renderAdapted(
      <ActiveFilters filters={filters} defaults={DEFAULTS} count={0} total={841} onReset={() => {}} />
    );
    expect(screen.queryByText(/Family: Research/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reset filters/i })).toBeInTheDocument();
  });

  it("reset filters calls onReset", async () => {
    const onReset = vi.fn();
    const filters = { ...DEFAULTS, fam: "research", fit: 95 };
    renderAdapted(
      <ActiveFilters filters={filters} defaults={DEFAULTS} count={0} total={841} onReset={onReset} />
    );
    const user = userEvent.setup();
    await act(async () => {
      await user.click(screen.getByRole("button", { name: /^reset filters$/i }));
    });
    expect(onReset).toHaveBeenCalledOnce();
  });
});

describe("EmptyFilterState", () => {
  it("names which filters are active, not a bare 'no results'", () => {
    const filters = { ...DEFAULTS, fam: "research", fit: 95 };
    renderAdapted(
      <EmptyFilterState filters={filters} defaults={DEFAULTS} onReset={() => {}} />
    );
    expect(screen.getByText(/Family: Research/)).toBeInTheDocument();
    expect(screen.getByText(/Fit: ≥ 95/)).toBeInTheDocument();
  });

  it("its reset button calls the same onReset as the count line's", async () => {
    const onReset = vi.fn();
    const filters = { ...DEFAULTS, fam: "research", fit: 95 };
    renderAdapted(
      <EmptyFilterState filters={filters} defaults={DEFAULTS} onReset={onReset} />
    );
    const user = userEvent.setup();
    await act(async () => {
      await user.click(screen.getByRole("button", { name: /reset filters/i }));
    });
    expect(onReset).toHaveBeenCalledOnce();
  });
});
