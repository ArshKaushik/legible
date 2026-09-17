// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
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
  it("renders all thirteen views under the three group headings", () => {
    render(<SkillAnalysisNav badges={BADGES} />);
    expect(screen.getAllByRole("link")).toHaveLength(13);
    for (const group of ["Work", "Read once", "Reference"]) {
      expect(screen.getByText(group)).toBeInTheDocument();
    }
  });

  it("uses the authored labels, not the slugs", () => {
    render(<SkillAnalysisNav badges={BADGES} />);
    expect(screen.getByRole("link", { name: /Diagnosis/ })).toHaveAttribute(
      "href",
      "/skill-analysis/gaps"
    );
    expect(screen.getByRole("link", { name: /Calendar/ })).toHaveAttribute(
      "href",
      "/skill-analysis/plan"
    );
    expect(screen.getByRole("link", { name: /Scorecard/ })).toHaveAttribute(
      "href",
      "/skill-analysis/score"
    );
    expect(screen.queryByRole("link", { name: /^Gaps/ })).not.toBeInTheDocument();
  });

  it("marks exactly the current route, and only on an exact match", () => {
    pathname = "/skill-analysis/gaps";
    render(<SkillAnalysisNav badges={BADGES} />);
    const current = screen.getAllByRole("link").filter((a) => a.getAttribute("aria-current"));
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveAttribute("href", "/skill-analysis/gaps");
  });

  it("renders a read-time as minutes and a count as a bare number", () => {
    render(<SkillAnalysisNav badges={BADGES} />);
    expect(screen.getByRole("link", { name: "Elicitation 14 min" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cuts 9" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Queue 6" })).toBeInTheDocument();
  });

  it("separates label from badge in the ACCESSIBLE name, not just visually", () => {
    // React strips whitespace between adjacent JSX elements, so the first
    // version of this component computed "Cuts9" and "Elicitation14 min" —
    // correct on screen, glued together for a screen reader. The assertions
    // above would pass on the broken version if they used a regex, so this
    // one checks the text content directly.
    render(<SkillAnalysisNav badges={BADGES} />);
    expect(screen.getByRole("link", { name: "Cuts 9" }).textContent).toBe("Cuts 9");
    expect(screen.getByRole("link", { name: "Elicitation 14 min" }).textContent).toBe(
      "Elicitation 14 min"
    );
  });

  it("renders a bare label for a view with no badge, not an empty slot", () => {
    render(<SkillAnalysisNav badges={BADGES} />);
    const now = screen.getByRole("link", { name: "Now" });
    expect(now).toHaveTextContent(/^Now$/);
    expect(screen.getByRole("link", { name: "Method" })).toHaveTextContent(/^Method$/);
  });

  it("keeps each view inside its own group", () => {
    render(<SkillAnalysisNav badges={BADGES} />);
    const groupOf = (label: string) =>
      screen.getByText(label).parentElement as HTMLElement;
    expect(within(groupOf("Work")).getAllByRole("link")).toHaveLength(3);
    expect(within(groupOf("Read once")).getAllByRole("link")).toHaveLength(4);
    expect(within(groupOf("Reference")).getAllByRole("link")).toHaveLength(6);
  });

  it("survives a badge map with nothing in it — the nav still navigates", () => {
    render(<SkillAnalysisNav badges={{}} />);
    expect(screen.getAllByRole("link")).toHaveLength(13);
    expect(screen.getByRole("link", { name: "Cuts" })).toBeInTheDocument();
  });
});
