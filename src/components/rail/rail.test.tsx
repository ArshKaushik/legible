// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * The rail's persistent import banner (phase 10c) — the one piece of it
 * this file tests. Nav rendering, active-state and the theme toggle are
 * simple enough to leave to the eye; the banner is not, because "the banner
 * disappears when nothing is pending" is a behaviour a screenshot only
 * catches by accident.
 *
 * `next-themes` is mocked out rather than wrapped in the real provider:
 * `ThemeToggle` is not what this file is about, and next-themes reaches for
 * `window.matchMedia`, which jsdom does not implement.
 */
vi.mock("next-themes", () => ({ useTheme: () => ({ theme: "system", setTheme: vi.fn() }) }));

let pathname = "/jobs";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ refresh: vi.fn() }),
}));
// The refresh panel's action reaches a `server-only` module; Next resolves
// that boundary at runtime, a plain test import cannot.
vi.mock("@/app/_actions/refresh", () => ({ startRefreshAction: vi.fn() }));

const { Rail } = await import("./rail");

afterEach(() => {
  cleanup();
  pathname = "/jobs";
});

describe("the pending banner", () => {
  it("renders nothing when clear — covers both a never-run migration and a fully-resolved one", () => {
    // `getPendingStatus` collapses "no file" and "every entry resolved"
    // into the same `clear` state, because the banner only ever cares
    // whether a question is open, not why there isn't one.
    render(<Rail pendingStatus={{ kind: "clear" }} />);
    expect(screen.queryByRole("link", { name: /still need/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /could not be read/ })).not.toBeInTheDocument();
  });

  it("names the count while questions are open, with correct singular/plural", () => {
    render(<Rail pendingStatus={{ kind: "open", count: 3 }} />);
    expect(screen.getByText("3 imported records still need a home")).toBeInTheDocument();
  });

  it("does not pluralise a count of exactly one", () => {
    render(<Rail pendingStatus={{ kind: "open", count: 1 }} />);
    expect(screen.getByText("1 imported record still needs a home")).toBeInTheDocument();
  });

  it("links to /import", () => {
    render(<Rail pendingStatus={{ kind: "open", count: 3 }} />);
    expect(screen.getByRole("link", { name: /still need/ })).toHaveAttribute("href", "/import");
  });

  it("surfaces a corrupt file as its own state, never as zero", () => {
    // Collapsing this into `clear` would tell you nothing is pending when
    // the truth is unknown; collapsing it into a fresh migration would claim
    // one was never run. Neither is honest, so it gets distinct copy.
    render(<Rail pendingStatus={{ kind: "error", message: "boom" }} />);
    const link = screen.getByRole("link", { name: /could not be read/ });
    expect(link).toHaveAttribute("href", "/import");
    expect(screen.queryByText(/still need/)).not.toBeInTheDocument();
  });

  it("defaults to clear when no status is passed", () => {
    render(<Rail />);
    expect(screen.queryByRole("link", { name: /still need/ })).not.toBeInTheDocument();
  });

  it("marks the banner current when already on /import", () => {
    pathname = "/import";
    render(<Rail pendingStatus={{ kind: "open", count: 2 }} />);
    expect(screen.getByRole("link", { name: /still need/ })).toHaveAttribute("aria-current", "page");
  });
});

