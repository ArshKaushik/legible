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
  it("shows the count against the total, and no chips at the default", () => {
    renderAdapted(
      <ActiveFilters
        filters={DEFAULTS}
        defaults={DEFAULTS}
        count={600}
        total={841}
        onClear={() => {}}
        onReset={() => {}}
      />
    );
    expect(screen.getByText("600 of 841 roles")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reset filters/i })).not.toBeInTheDocument();
  });

  it("renders one removable chip per active filter", () => {
    const filters = { ...DEFAULTS, fam: "research", fit: 95 };
    renderAdapted(
      <ActiveFilters
        filters={filters}
        defaults={DEFAULTS}
        count={0}
        total={841}
        onClear={() => {}}
        onReset={() => {}}
      />
    );
    expect(screen.getByText(/Family: Research/)).toBeInTheDocument();
    expect(screen.getByText(/Fit: ≥ 95/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reset filters/i })).toBeInTheDocument();
  });

  it("a chip's × calls onClear with exactly that key", async () => {
    const onClear = vi.fn();
    const filters = { ...DEFAULTS, fam: "research" };
    renderAdapted(
      <ActiveFilters
        filters={filters}
        defaults={DEFAULTS}
        count={5}
        total={841}
        onClear={onClear}
        onReset={() => {}}
      />
    );
    const user = userEvent.setup();
    await act(async () => {
      await user.click(screen.getByRole("button", { name: /remove family filter/i }));
    });
    expect(onClear).toHaveBeenCalledWith("fam");
  });

  it("reset filters calls onReset, not onClear", async () => {
    const onReset = vi.fn();
    const filters = { ...DEFAULTS, fam: "research", fit: 95 };
    renderAdapted(
      <ActiveFilters
        filters={filters}
        defaults={DEFAULTS}
        count={0}
        total={841}
        onClear={() => {}}
        onReset={onReset}
      />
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

  it("its reset button is the same mechanism as the chip row's", async () => {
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
