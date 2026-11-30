// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SkillAnalysis } from "@/lib/skill-analysis";
import { CapabilityScatter } from "./capability-scatter";
import { ParetoChart } from "./pareto-chart";
import { Prose } from "./prose";

/**
 * `ChartContainer`'s `ResponsiveContainer` falls back to its
 * `initialDimension` under jsdom's zero layout, which is enough for Recharts
 * to compute real geometry — the same thing the removed `fit-histogram.test.tsx` relied
 * on, verified there by probing rather than assuming.
 */
const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(process.cwd(), "database/harvest/skill-analysis.json"), "utf8")
);

afterEach(cleanup);

describe("CapabilityScatter", () => {
  const renderIt = () =>
    render(
      <CapabilityScatter
        scatter={harvest.scatter}
        thresh={harvest.meta.thresh}
        legibilityShare={harvest.meta.legibility_share}
      />
    );

  it("renders every scored capability as a dot", () => {
    const { container } = renderIt();
    // Recharts draws each scatter point as its own <circle>.
    expect(container.querySelectorAll(".recharts-scatter-symbol")).toHaveLength(
      harvest.scatter.length
    );
  });

  it("labels all four quadrants with live counts", () => {
    const { container } = renderIt();
    // Scoped to the quadrant labels' own oversized count tspan, since bare
    // digits also appear as axis ticks and in the table below.
    const counts = Array.from(container.querySelectorAll('tspan[font-size="20"]')).map(
      (t) => t.textContent
    );
    // tr 14 / br 12 / tl 3 / bl 6 at the real threshold, in render order
    // tl, tr, bl, br.
    expect(counts).toEqual(["3", "14", "6", "12"]);
    expect(screen.getByText("Proven")).toBeInTheDocument();
    expect(screen.getByText("Looks better than it is")).toBeInTheDocument();
    expect(screen.getByText("Real gaps")).toBeInTheDocument();
    expect(screen.getByText("You can do it. Nobody can tell.")).toBeInTheDocument();
  });

  it("leads with the bottom-right count and the share it carries", () => {
    renderIt();
    expect(
      screen.getByText(
        // `[\s\S]` rather than the `s` (dotAll) flag, which this tsconfig's
        // target predates.
        /12 of 35 capabilities sit bottom right[\s\S]*That box holds 70% of all gap mass\./
      )
    ).toBeInTheDocument();
  });

  it("names only the four capabilities the source names, using its short forms", () => {
    const { container } = renderIt();
    // Recharts renders a LabelList entry per labelled point; the full names
    // also appear in the table, so this counts the plot labels alone.
    const plotLabels = Array.from(
      container.querySelectorAll(".recharts-label-list text")
    ).map((t) => t.textContent);
    expect(plotLabels.sort()).toEqual([
      "Figma",
      "MCP authoring",
      "autonomy in ambiguity",
      "visual & UI craft",
    ]);
    // The source's two shortenings are applied, so neither long form reaches
    // the plot.
    expect(plotLabels).not.toContain("MCP authoring (his headline artifact)");
    expect(plotLabels).not.toContain("Figma proficiency");
  });

  it("carries the full data table and the score key behind the disclosure", () => {
    renderIt();
    expect(screen.getByText("View as a table")).toBeInTheDocument();
    expect(screen.getByText("sets direction, defends tradeoffs under pushback")).toBeInTheDocument();
    expect(screen.getByText("visible and verifiable in under 90 seconds")).toBeInTheDocument();
    expect(
      screen.getByText(`All ${harvest.scatter.length} scored capabilities, by gap mass`)
    ).toBeInTheDocument();
  });

  it("states the threshold in the legend rather than leaving 2.5 implicit", () => {
    renderIt();
    expect(screen.getByText(/The dividing lines are at 2\.5\./)).toBeInTheDocument();
  });
});

describe("ParetoChart", () => {
  const renderIt = () =>
    render(
      <ParetoChart pareto={harvest.pareto} boundaryIndex={harvest.meta.pareto_boundary_index} />
    );

  it("draws one bar per ranked gap", () => {
    const { container } = renderIt();
    expect(container.querySelectorAll(".recharts-bar-rectangle")).toHaveLength(
      harvest.pareto.length
    );
  });

  it("derives '10 of 18' rather than repeating the source's frozen literal", () => {
    // `dashboard.html:3708` hardcodes "80% of gap mass takes 10 of 18 gaps"
    // while the paragraph right below it computes the same two numbers.
    renderIt();
    expect(
      screen.getByText("80% of gap mass takes 10 of 18 gaps. There is no knee.")
    ).toBeInTheDocument();
  });

  it("marks where 80% is reached, from the embedded boundary index", () => {
    renderIt();
    expect(screen.getByText("80% is reached here, at gap 10")).toBeInTheDocument();
  });

  it("moves the claim with the data instead of staying at 10", () => {
    render(<ParetoChart pareto={harvest.pareto} boundaryIndex={3} />);
    expect(
      screen.getByText("80% of gap mass takes 4 of 18 gaps. There is no knee.")
    ).toBeInTheDocument();
    expect(screen.getByText("80% is reached here, at gap 4")).toBeInTheDocument();
  });

  it("reports the top gap's share and what fraction of gaps 80% takes", () => {
    renderIt();
    // 19.3% and 10/18 = 56%.
    expect(screen.getByText(/The largest single gap carries 19\.3%/)).toBeInTheDocument();
    expect(screen.getByText(/which is 56% of them/)).toBeInTheDocument();
  });

  it("puts every gap in the table with its share and cumulative", () => {
    const { container } = renderIt();
    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(harvest.pareto.length);
    expect(screen.getByText("autonomy in ambiguity")).toBeInTheDocument();
    // The top gap's share appears twice — in the note's prose and in its row.
    expect(screen.getAllByText("19.3%")).toHaveLength(2);
    // The last row's cumulative is exactly 100, not 99.9.
    expect(rows[rows.length - 1].textContent).toContain("100%");
  });

  it("is a single-axis chart — no second y-scale anywhere", () => {
    // Audit check 24 greps the source for `yAxisId`; this is the rendered
    // equivalent, since the whole reason bars plot `share` rather than
    // `mass` is to keep both series on one 0–100 axis.
    const { container } = renderIt();
    expect(container.querySelectorAll(".recharts-yAxis")).toHaveLength(1);
  });
});

describe("Prose", () => {
  it("renders the fragment's own HTML", () => {
    render(<Prose html="<p>A finished <strong>fragment</strong>.</p>" />);
    expect(screen.getByText("fragment")).toBeInTheDocument();
  });

  it("gives inline code an explicit foreground colour — bug #134's shape", () => {
    // Inline `<code>` inheriting the ambient muted colour measured 4.34:1.
    const { container } = render(<Prose html="<p>see <code>conversion_signal</code></p>" />);
    expect(container.firstElementChild?.className).toContain("[&_code]:text-foreground");
  });

  it("keeps a scroll affordance for the table-heavy fragments — bug #157's shape", () => {
    const { container } = render(<Prose html="<table><tr><td>x</td></tr></table>" />);
    expect(container.firstElementChild?.className).toContain("overflow-x-auto");
  });
});
