// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ViewBadge } from "@/lib/skill-analysis-nav";

let pathname = "/skill-analysis/now";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const { SkillAnalysisNav } = await import("./skill-analysis-nav");

afterEach(() => {
  cleanup();
  pathname = "/skill-analysis/now";
});

/** The real badge set the layout computes, measured against the prototype. */
const BADGES: Record<string, ViewBadge | undefined> = {
  now: undefined,
  queue: { kind: "count", value: 6 },
  moves: { kind: "count", value: 6 },
  findings: { kind: "mins", value: 2 },
  gaps: { kind: "mins", value: 3 },
  channels: { kind: "mins", value: 6 },
  plan: { kind: "mins", value: 2 },
  score: { kind: "mins", value: 3 },
  elicit: { kind: "mins", value: 14 },
  corpus: { kind: "mins", value: 2 },
  market: { kind: "mins", value: 4 },
  cuts: { kind: "count", value: 9 },
  method: undefined,
};

describe("SkillAnalysisNav", () => {
  it("shows only the current group's views as tabs", () => {
    pathname = "/skill-analysis/queue";
    render(<SkillAnalysisNav badges={BADGES} />);
    expect(screen.getByRole("navigation", { name: "Action" })).toBeInTheDocument();
    expect(screen.getAllByRole("link").map((a) => a.textContent?.trim())).toEqual([
      "Now",
      "Queue 6",
      "Moves 6",
    ]);
  });

  it("switches group with the path: Analysis has four tabs, Reference six", () => {
    pathname = "/skill-analysis/gaps";
    const { unmount } = render(<SkillAnalysisNav badges={BADGES} />);
    expect(screen.getAllByRole("link")).toHaveLength(4);
    unmount();
    pathname = "/skill-analysis/method";
    render(<SkillAnalysisNav badges={BADGES} />);
    expect(screen.getAllByRole("link")).toHaveLength(6);
  });

  it("uses the authored labels, not the slugs", () => {
    pathname = "/skill-analysis/findings";
    render(<SkillAnalysisNav badges={BADGES} />);
    expect(screen.getByRole("link", { name: /Diagnosis/ })).toHaveAttribute(
      "href",
      "/skill-analysis/gaps"
    );
    expect(screen.getByRole("link", { name: /Calendar/ })).toHaveAttribute(
      "href",
      "/skill-analysis/plan"
    );
    expect(screen.queryByRole("link", { name: /^Gaps/ })).not.toBeInTheDocument();
  });

  it("marks exactly the current route", () => {
    pathname = "/skill-analysis/gaps";
    render(<SkillAnalysisNav badges={BADGES} />);
    const current = screen.getAllByRole("link").filter((a) => a.getAttribute("aria-current"));
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveAttribute("href", "/skill-analysis/gaps");
  });

  it("separates label from badge in the ACCESSIBLE name, not just visually", () => {
    // React strips whitespace between adjacent JSX elements, so the first
    // version computed "Cuts9" — correct on screen, glued for a screen reader.
    pathname = "/skill-analysis/cuts";
    render(<SkillAnalysisNav badges={BADGES} />);
    expect(screen.getByRole("link", { name: "Cuts 9" }).textContent).toBe("Cuts 9");
    expect(screen.getByRole("link", { name: "Elicitation 14 min" }).textContent).toBe(
      "Elicitation 14 min"
    );
  });

  it("renders a bare label for a view with no badge, not an empty slot", () => {
    render(<SkillAnalysisNav badges={BADGES} />);
    expect(screen.getByRole("link", { name: "Now" })).toHaveTextContent(/^Now$/);
  });

  it("survives a badge map with nothing in it", () => {
    pathname = "/skill-analysis/cuts";
    render(<SkillAnalysisNav badges={{}} />);
    expect(screen.getByRole("link", { name: "Cuts" })).toBeInTheDocument();
  });

  it("renders nothing outside the section", () => {
    pathname = "/skill-analysis";
    const { container } = render(<SkillAnalysisNav badges={BADGES} />);
    expect(container).toBeEmptyDOMElement();
  });
});
