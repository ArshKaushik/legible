// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SkillAnalysis } from "@/lib/skill-analysis";
import { GapWaffle } from "./gap-waffle";
import { TwoByTwo } from "./two-by-two";

const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(process.cwd(), "database/harvest/skill-analysis.json"), "utf8")
);

afterEach(cleanup);

describe("GapWaffle — figSplit's rewired literals", () => {
  it("draws one square per ranked gap, not a hardcoded 18", () => {
    const { container } = render(<GapWaffle pareto={harvest.pareto} />);
    expect(container.querySelectorAll("svg rect")).toHaveLength(harvest.pareto.length);
  });

  it("fills exactly the legibility-bound count and outlines the rest", () => {
    const { container } = render(<GapWaffle pareto={harvest.pareto} />);
    const rects = Array.from(container.querySelectorAll("svg rect"));
    const filled = rects.filter((r) => r.getAttribute("fill") === "var(--primary)");
    const hollow = rects.filter((r) => r.getAttribute("fill") === "none");
    expect(filled).toHaveLength(12);
    expect(hollow).toHaveLength(6);
  });

  it("states both counts in the legend and the accessible name", () => {
    render(<GapWaffle pareto={harvest.pareto} />);
    expect(screen.getByText("■ 12 you can already do")).toBeInTheDocument();
    expect(screen.getByText("6 you cannot yet □")).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: "18 gaps. 12 are things you can already do that nobody can see. 6 you cannot do yet.",
      })
    ).toBeInTheDocument();
  });

  it("follows the data rather than the literals when the split changes", () => {
    // The whole point of rewiring: a re-score must move the picture.
    const pareto = harvest.pareto.map((p) => ({ ...p, axis: "capability" as const }));
    const { container } = render(<GapWaffle pareto={pareto} />);
    const rects = Array.from(container.querySelectorAll("svg rect"));
    expect(rects.filter((r) => r.getAttribute("fill") === "var(--primary)")).toHaveLength(0);
    expect(screen.getByText("■ 0 you can already do")).toBeInTheDocument();
  });

  it("names both axes in its table view", () => {
    render(<GapWaffle pareto={harvest.pareto} />);
    expect(screen.getByText("View as a table")).toBeInTheDocument();
    expect(screen.getByText("Legibility")).toBeInTheDocument();
    expect(screen.getByText("Capability")).toBeInTheDocument();
  });
});

describe("TwoByTwo — the '12 skills here' rewiring", () => {
  it("labels the shaded corner from live quadrant counts", () => {
    // `dashboard.html:2898` hardcodes the string '12 skills here'.
    render(<TwoByTwo scatter={harvest.scatter} thresh={harvest.meta.thresh} />);
    expect(screen.getByText("12 skills here")).toBeInTheDocument();
  });

  it("moves with the threshold rather than staying at 12", () => {
    // Above the data's range (cap tops out at 4) nothing clears the
    // threshold, so every point falls bottom-LEFT and the shaded corner
    // empties. A frozen literal would still read 12.
    render(<TwoByTwo scatter={harvest.scatter} thresh={10} />);
    expect(screen.getByText("0 skills here")).toBeInTheDocument();
  });

  it("keeps the other three quadrant names, which are copy rather than data", () => {
    render(<TwoByTwo scatter={harvest.scatter} thresh={harvest.meta.thresh} />);
    expect(screen.getByText("Looks better")).toBeInTheDocument();
    expect(screen.getByText("Proven")).toBeInTheDocument();
    expect(screen.getByText("Real gaps")).toBeInTheDocument();
  });

  it("puts all four quadrant counts and masses in the table view", () => {
    render(<TwoByTwo scatter={harvest.scatter} thresh={harvest.meta.thresh} />);
    // tr 14 / br 12 / tl 3 / bl 6, measured in 15a.
    for (const n of ["14", "12", "3", "6"]) {
      expect(screen.getAllByText(n).length).toBeGreaterThan(0);
    }
    expect(screen.getByText("You can do it. Nobody can tell.")).toBeInTheDocument();
  });

  it("names the count in its accessible description too", () => {
    render(<TwoByTwo scatter={harvest.scatter} thresh={harvest.meta.thresh} />);
    expect(
      screen.getByRole("img", {
        name: /12 skills sit in the bottom-right corner/,
      })
    ).toBeInTheDocument();
  });
});
