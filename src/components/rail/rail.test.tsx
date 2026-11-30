// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
const { TooltipProvider } = await import("@/components/ui/tooltip");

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


describe("the restructured nav (2026-11-26)", () => {
  const headings = () =>
    Array.from(document.querySelectorAll("nav div > p.uppercase")).map((p) => p.textContent);

  it("has Job, Skill and Others sections, with Home and Social above them", () => {
    render(<Rail />);
    expect(headings()).toEqual(["Job", "Skill", "Others"]);
    const labels = screen.getAllByRole("link").map((a) => a.textContent?.trim());
    expect(labels.slice(1, 3)).toEqual(["Home", "Social"]);
    expect(labels).not.toContain("Skill Analysis");
  });

  it("lists the five job views in the agreed order", () => {
    render(<Rail />);
    const names = screen.getAllByRole("link").map((a) => a.textContent?.trim());
    const i = names.indexOf("Open roles");
    expect(names.slice(i, i + 5)).toEqual([
      "Open roles",
      "Pipeline",
      "Recently funded",
      "New Grad 2027",
      "Companies",
    ]);
  });

  it("marks a Skill item current on every tab of its group, and only that item", () => {
    pathname = "/skill-analysis/gaps";
    render(<Rail />);
    const current = screen.getAllByRole("link").filter((a) => a.getAttribute("aria-current"));
    expect(current.map((a) => a.textContent?.trim())).toEqual(["Analysis"]);
    expect(screen.getByRole("link", { name: "Action" })).toHaveAttribute(
      "href",
      "/skill-analysis/now"
    );
  });

  it("does not mark Home current on every page", () => {
    pathname = "/jobs";
    render(<Rail />);
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });
});

describe("collapsing the sidebar (2026-11-26)", () => {
  const renderRail = (initialCollapsed = false) =>
    render(
      <TooltipProvider>
        <Rail initialCollapsed={initialCollapsed} />
      </TooltipProvider>
    );

  it("collapses to a strip with only the expand button, and expands back", () => {
    renderRail();
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(screen.queryByRole("link", { name: "Open roles" })).not.toBeInTheDocument();
    const expand = screen.getByRole("button", { name: "Expand sidebar" });
    fireEvent.click(expand);
    expect(screen.getByRole("link", { name: "Open roles" })).toBeInTheDocument();
  });

  it("remembers the choice in a cookie the layout reads on the next load", () => {
    renderRail();
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(document.cookie).toContain("legible-rail=collapsed");
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(document.cookie).toContain("legible-rail=open");
  });

  it("starts collapsed when the cookie says so", () => {
    renderRail(true);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Home" })).not.toBeInTheDocument();
  });

  it("toggles with Cmd+\\ or Ctrl+\\, and ignores a bare backslash", () => {
    renderRail();
    fireEvent.keyDown(window, { key: "\\" });
    expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "\\", metaKey: true });
    expect(screen.queryByRole("link", { name: "Home" })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: "\\", ctrlKey: true });
    expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
  });
});
