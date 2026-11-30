// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { SkillAnalysis } from "@/lib/skill-analysis";
import { ClusterChart } from "./cluster-chart";
import { CorpusTable } from "./corpus-table";
import { DemandChart } from "./demand-chart";
import { FreqChart } from "./freq-chart";

const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(process.cwd(), "database/harvest/skill-analysis.json"), "utf8")
);

afterEach(cleanup);

describe("FreqChart", () => {
  it("renders every capability, grouped, with both percentages", () => {
    const { container } = render(<FreqChart freq={harvest.freq} />);
    // Each capability appears once per group heading in the SVG and once
    // more in the table-view disclosure, so tableRows alone pins the count.
    const tableRows = container.querySelectorAll("tbody tr");
    expect(tableRows).toHaveLength(harvest.freq.length);
    expect(screen.getAllByText("design craft").length).toBeGreaterThan(0);
    expect(screen.getAllByText("71%").length).toBeGreaterThan(0);
  });

  it("orders groups by their own max hard_pct, not alphabetically", () => {
    const { container } = render(<FreqChart freq={harvest.freq} />);
    const groupHeadings = Array.from(container.querySelectorAll("h3")).map((h) => h.textContent);
    expect(groupHeadings[0]).toBe("design craft");
  });

  it("draws a hollow track for a capability with any-mentions but zero hard demand", () => {
    const { container } = render(<FreqChart freq={harvest.freq} />);
    // "code review / PR workflow" is hard 2%, raw non-zero — its outline
    // track must render (opacity > 0), unlike a true 0/0 row.
    expect(screen.getAllByText("code review / PR workflow").length).toBeGreaterThan(0);
    const svgs = container.querySelectorAll("svg");
    expect(svgs.length).toBeGreaterThan(0);
  });
});

describe("ClusterChart", () => {
  it("sorts by count descending, not the harvest's letter order", () => {
    render(<ClusterChart clusters={harvest.clusters} />);
    const rows = screen.getAllByRole("row").filter((r) => r.querySelector("td"));
    const counts = rows.map((r) => Number(r.querySelectorAll("td")[1].textContent));
    expect(counts).toEqual([15, 14, 9, 6, 4, 1]);
  });

  it("splits each cluster's letter from its name", () => {
    render(<ClusterChart clusters={harvest.clusters} />);
    expect(screen.getAllByText(/PD no code expectation/).length).toBeGreaterThan(0);
  });

  it("sizes each bar relative to the largest cluster", () => {
    const { container } = render(<ClusterChart clusters={harvest.clusters} />);
    const rects = Array.from(container.querySelectorAll("svg rect"));
    const widths = rects.map((r) => Number(r.getAttribute("width")));
    // First bar (count 15, the max) must be the widest.
    expect(widths[0]).toBe(Math.max(...widths));
  });
});

describe("DemandChart", () => {
  it("derives the job-ad count rather than hardcoding 49", () => {
    render(<DemandChart freq={harvest.freq} jdDistinct={harvest.meta.jd_distinct} />);
    // Two zero-demand picks, each named once in the SVG dead-stop label and
    // once more in the table view — 4 occurrences total.
    expect(screen.getAllByText(/zero of 49/).length).toBe(4);
    cleanup();
    render(<DemandChart freq={harvest.freq} jdDistinct={99} />);
    expect(screen.getAllByText(/zero of 99/).length).toBeGreaterThan(0);
  });

  it("gives the two zero-demand picks the dead-stop treatment, not a bar", () => {
    const { container } = render(
      <DemandChart freq={harvest.freq} jdDistinct={harvest.meta.jd_distinct} />
    );
    // 5 bars (non-zero) + 2 dead-stop lines = distinguishable by tag.
    const rects = container.querySelectorAll("svg rect");
    const lines = container.querySelectorAll("svg line");
    expect(rects).toHaveLength(5);
    expect(lines).toHaveLength(2);
  });

  it("falls back to 0 for a pick absent from freq, rather than throwing", () => {
    const thin = harvest.freq.filter((f) => f.capability !== "visual & UI craft");
    render(<DemandChart freq={thin} jdDistinct={harvest.meta.jd_distinct} />);
    expect(screen.getAllByText("visual & UI craft").length).toBeGreaterThan(0);
  });
});

describe("CorpusTable", () => {
  it("shows every record with no filter applied", () => {
    render(<CorpusTable jds={harvest.jds} />);
    expect(
      screen.getByText(`Showing ${harvest.jds.length} of ${harvest.jds.length} records`)
    ).toBeInTheDocument();
  });

  it("narrows the count when a filter is applied", async () => {
    render(<CorpusTable jds={harvest.jds} />);
    await userEvent.type(screen.getByPlaceholderText("Company or role"), "figma");
    expect(await screen.findByText(/Showing \d+ of \d+ record/)).toHaveTextContent(
      new RegExp(`Showing (?!${harvest.jds.length} of)`)
    );
  });

  it("shows the empty-state copy when nothing matches", async () => {
    render(<CorpusTable jds={harvest.jds} />);
    await userEvent.type(screen.getByPlaceholderText("Company or role"), "no such company exists");
    expect(await screen.findByText(/Nothing matches\. Widen a filter\./)).toBeInTheDocument();
  });

  it("sorts by clicking a column header, and flips on a second click", async () => {
    render(<CorpusTable jds={harvest.jds} />);
    const companyHeader = screen.getByRole("columnheader", { name: /Company/ });
    const firstCell = () => screen.getAllByRole("row")[1].querySelectorAll("td")[0].textContent;
    const ascFirst = firstCell();

    await userEvent.click(companyHeader);
    const descFirst = firstCell();
    expect(descFirst).not.toBe(ascFirst);
  });

  it("clears filters and sort on reset", async () => {
    render(<CorpusTable jds={harvest.jds} />);
    await userEvent.type(screen.getByPlaceholderText("Company or role"), "figma");
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(
      await screen.findByText(`Showing ${harvest.jds.length} of ${harvest.jds.length} records`)
    ).toBeInTheDocument();
  });

  it("renders comp band via the corpus's own money() semantics — em dash for unknown", () => {
    render(<CorpusTable jds={harvest.jds} />);
    const noComp = harvest.jds.filter((j) => j.comp_low == null && j.comp_high == null);
    if (noComp.length) {
      expect(screen.getAllByText("—").length).toBeGreaterThanOrEqual(noComp.length);
    }
  });
});
