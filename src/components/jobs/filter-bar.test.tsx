// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Facets } from "@/lib/job";
import { HIDDEN_BY_ACTIONED, KEPT_BY_ACTIONED } from "@/lib/statuses";
import { FilterBar } from "./filter-bar";

/**
 * The first sub-phase in this build to genuinely need jsdom.
 * `renderToStaticMarkup` (used everywhere from phase 3b on) skips React's
 * effect phase entirely, and nuqs's adapter machinery — reading the URL
 * back, flushing a throttled write — runs through effects. Confirmed by
 * probing: a `setFilters` call after `renderToStaticMarkup` produced a
 * state update with zero `onUrlUpdate` events, not because throttling
 * delayed it, but because nothing was mounted to flush it. The identical
 * call under `render()` + `act()` works.
 *
 * This file holds render/composition assertions only — every control
 * present, real labels, the hide-actioned tooltip copy, degrading a stale
 * URL. The async URL-transition and throttle-timing tests live in
 * `use-job-filters.test.tsx`, in a SEPARATE file on purpose: nuqs's own
 * docs call its update queue "a shared global", and mixing render-only
 * tests with multiple real-timer setFilters()-and-wait cycles in one file
 * produced tests that failed only in the full run and passed individually
 * with no thrown error, no console.error and no unhandled rejection —
 * module-level state bleeding between tests in ways this file's own
 * cleanup (RTL's `cleanup()`, a DOM reset, a URL reset) could not reach.
 * Splitting by concern, so each file gets vitest's own per-file module
 * registry, resolved it completely. See bug report #64.
 */

afterEach(() => cleanup());

const FACETS: Facets = {
  fam: ["product", "engineering"],
  arch: ["A", "B", "C", "D", "E", "F"],
  sen: ["mid", "senior"],
  plat: ["greenhouse", "ashby"],
  fric: ["low", "medium", "high"],
  live: ["live", "closed", "unverified"],
  kind: ["full-time", "internship"],
  spons: ["unstated", "explicit-yes"],
};

function renderBar(searchParams?: string) {
  const onUrlUpdate = vi.fn();
  const utils = render(<FilterBar facets={FACETS} />, {
    wrapper: ({ children }) => (
      <NuqsTestingAdapter hasMemory searchParams={searchParams} onUrlUpdate={onUrlUpdate}>
        {children}
      </NuqsTestingAdapter>
    ),
  });
  return { ...utils, onUrlUpdate };
}

describe("all sixteen controls are present", () => {
  it("renders the free-text search", () => {
    renderBar();
    expect(screen.getByPlaceholderText(/title, company, description/i)).toBeInTheDocument();
  });

  it("renders every categorical select, including wp — the control the prototype never had", () => {
    renderBar();
    for (const label of [
      "Family", "Archetype", "Seniority", "Platform", "Friction",
      "Kind", "Sponsor", "AI-facing", "Workplace", "Posting", "Posted",
    ]) {
      expect(screen.getByRole("combobox", { name: label })).toBeInTheDocument();
    }
  });

  it("renders arch with REAL labels, not bare letters", () => {
    // The spec's own done-condition names this specifically: a bare-letter
    // select is a fix nobody uses.
    renderBar("?arch=D");
    expect(screen.getByRole("combobox", { name: "Archetype" }).textContent).toMatch(/D — /);
  });

  it("renders fit, comp and hide actioned as buttons; reset lives on the count line now", () => {
    renderBar();
    expect(screen.getByRole("button", { name: "Minimum fit: 60" })).toHaveTextContent("Fit≥ 60");
    expect(screen.getByRole("combobox", { name: "Comp" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide actioned" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reset filters/i })).not.toBeInTheDocument();
  });

  it("renders 'posted' (fresh) — present in the data layer and the prototype, missing from the spec's own control table", () => {
    renderBar();
    expect(screen.getByRole("combobox", { name: "Posted" })).toBeInTheDocument();
  });
});

/**
 * 13b — axe's `button-name`/`label` checks found EVERY select and the fit
 * slider had a visible label with nothing wired to the control it sat
 * above: a bare `<span>`, not a `<label for>` or `aria-label`. A screen
 * reader announced "combo box" with no name at all for any of them. These
 * lock the fix rather than just the visible text, which the tests above
 * already covered and would keep passing even if the association broke
 * again — `getByText` finds a label REGARDLESS of whether anything points
 * at it; only `getByLabelText` proves the connection actually exists.
 */
describe("every control has a REAL accessible name, not just visible text", () => {
  it.each([
    "Family", "Archetype", "Seniority", "Platform", "Friction",
    "Kind", "Sponsor", "AI-facing", "Workplace", "Posting", "Posted", "Comp",
  ])("%s is reachable by its label, not just visible nearby", (label) => {
    renderBar();
    expect(screen.getByLabelText(label)).toBeInTheDocument();
  });

  it("the fit slider has an accessible name distinct from its ever-changing visible text", async () => {
    renderBar();
    // The slider lives in the Fit button's popover.
    await act(async () => screen.getByRole("button", { name: "Minimum fit: 60" }).click());
    // The visible span reads "fit ≥ 60" and changes with the value; the
    // slider's OWN name is stable, via aria-label on the underlying input
    // (Slider.Root's aria-label does not reach it — see slider.tsx).
    expect(screen.getByLabelText("Minimum fit score")).toBeInTheDocument();
  });
});

describe("hide actioned — must show its own state", () => {
  // The prototype bug this fixes: the filter worked but the button's `.on`
  // class was computed once when the bar was built and the bar was never
  // rebuilt on a filter change, so the chip silently lied about whether
  // hideDone was active.
  it("is a toggle that shows its own state", async () => {
    const user = userEvent.setup();
    renderBar();
    const toggle = screen.getByRole("button", { name: "Hide actioned" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(toggle.className).toMatch(/border-dashed/);

    await act(() => user.click(toggle));

    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(toggle.className).not.toMatch(/border-dashed/);
  });

  it("spells out exactly what it hides and keeps, from the real STATUSES list", async () => {
    const user = userEvent.setup();
    renderBar();
    await act(() => user.hover(screen.getByText("Hide actioned")));

    await waitFor(() => {
      expect(screen.getByText(new RegExp(HIDDEN_BY_ACTIONED[0]))).toBeInTheDocument();
    });
    expect(screen.getByText(new RegExp(KEPT_BY_ACTIONED[0]))).toBeInTheDocument();
  });
});

describe("a stale or hand-edited URL degrades to the default", () => {
  it("does not crash or zero the effective value on an unknown facet", () => {
    // `?fam=deleted-family` — a family that no longer exists in the harvest.
    renderBar("?fam=deleted-family&sen=mid");
    expect(screen.getByRole("combobox", { name: "Family" })).toHaveTextContent(/^Family▼?$/);
    expect(screen.getByRole("combobox", { name: "Seniority" })).toHaveTextContent("Seniority:Mid");
  });
});

describe("compact filter buttons (2026-11-26)", () => {
  it("shows only the name while unset, and name plus value once set", () => {
    renderBar("?sen=mid");
    expect(screen.getByRole("combobox", { name: "Family" })).toHaveTextContent(/^Family▼?$/);
    expect(screen.getByRole("combobox", { name: "Seniority" })).toHaveTextContent("Seniority:Mid");
  });

  it("a set filter's × clears it, and an unset one has no ×", async () => {
    renderBar("?sen=mid");
    expect(screen.queryByRole("button", { name: "Clear Family" })).not.toBeInTheDocument();
    await act(async () => screen.getByRole("button", { name: "Clear Seniority" }).click());
    expect(screen.getByRole("combobox", { name: "Seniority" })).toHaveTextContent(/^Seniority▼?$/);
  });

  it("Posting starts on Live, and 'any posting' is a real value that survives a reload", () => {
    renderBar();
    expect(screen.getByRole("combobox", { name: "Posting" })).toHaveTextContent("Posting:Live");
    cleanup();
    renderBar("?live=all");
    expect(screen.getByRole("combobox", { name: "Posting" })).toHaveTextContent(/^Posting▼?$/);
  });

  it("search has no visible label, only its icon, and keeps its accessible name", () => {
    renderBar();
    expect(screen.queryByText("Search")).not.toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search" })).toHaveAttribute("id", "job-search");
  });
});
