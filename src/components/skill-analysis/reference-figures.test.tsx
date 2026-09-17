// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Elicitation, MovedScore, SkillAnalysis } from "@/lib/skill-analysis";
import { DumbbellChart } from "./dumbbell-chart";
import { ElicitationRecord } from "./elicitation-record";
import { MovedScores } from "./moved-scores";

const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(process.cwd(), "database/harvest/skill-analysis.json"), "utf8")
);
const moved: MovedScore[] = JSON.parse(
  readFileSync(join(process.cwd(), "database/content/skill-analysis/moved-scores.json"), "utf8")
);
const record: Elicitation = JSON.parse(
  readFileSync(join(process.cwd(), "database/content/skill-analysis/elicitation.json"), "utf8")
);

afterEach(cleanup);

describe("DumbbellChart", () => {
  it("plots the top 16 of the capabilities at or above 10% hard demand", () => {
    const { container } = render(<DumbbellChart scatter={harvest.scatter} />);
    // 27 rows clear the filter; the source slices to 16.
    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(16);
  });

  it("orders by hard demand descending, ties keeping harvest order", () => {
    render(<DumbbellChart scatter={harvest.scatter} />);
    const cells = screen.getAllByRole("row").slice(1).map((r) => r.textContent ?? "");
    const pcts = cells.map((t) => Number(/(\d+)%/.exec(t)?.[1] ?? 0));
    expect(pcts).toEqual([...pcts].sort((a, b) => b - a));
    expect(pcts[0]).toBe(71);
    // The 16/17 cut falls between 24% and 22%, so membership is unambiguous.
    expect(pcts[15]).toBe(24);
  });

  it("shows long capability names in full rather than truncating them", () => {
    // The source cuts anything over 26 characters to 25 plus an ellipsis;
    // four of these sixteen are 27–28 characters.
    render(<DumbbellChart scatter={harvest.scatter} />);
    for (const name of [
      "communication & storytelling",
      "designing AI-facing surfaces",
      "influence & stakeholder nav",
      "writes/ships production code",
    ]) {
      expect(screen.getAllByText(name).length).toBeGreaterThan(0);
    }
    expect(screen.queryByText(/…/)).not.toBeInTheDocument();
  });

  it("draws the hollow marker wider than the filled one so coincident scores stay readable", () => {
    // 8 of the 16 score equal on both axes; at equal radii the ring is a
    // sliver behind the dot.
    const { container } = render(<DumbbellChart scatter={harvest.scatter} />);
    const circles = Array.from(container.querySelectorAll("svg circle"));
    const filled = circles.filter((c) => c.getAttribute("fill") === "var(--primary)");
    const hollow = circles.filter((c) => c.getAttribute("fill") === "none");
    expect(filled).toHaveLength(16);
    expect(hollow).toHaveLength(16);
    expect(Number(hollow[0].getAttribute("r"))).toBeGreaterThan(
      Number(filled[0].getAttribute("r"))
    );
  });

  it("counts the underselling rows rather than asserting a number", () => {
    render(<DumbbellChart scatter={harvest.scatter} />);
    // Measured: 6 of the 16 score lower on legibility than capability.
    expect(
      screen.getByText("6 of these 16 score lower on what a stranger can verify than on what you can actually do.")
    ).toBeInTheDocument();
  });

  it("derives the row count in its claim instead of hardcoding 16", () => {
    const thin = harvest.scatter.filter((r) => r.hard_pct >= 60);
    render(<DumbbellChart scatter={thin} />);
    expect(screen.getByText(/^The 3 skills employers ask for most/)).toBeInTheDocument();
  });
});

describe("MovedScores — figMoved, rewired to content", () => {
  it("draws one row per moved score, from the content file", () => {
    const { container } = render(<MovedScores rows={moved} />);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(4);
    expect(screen.getAllByText("MCP, your headline work").length).toBeGreaterThan(0);
  });

  it("derives the direction counts, which the source hardcodes", () => {
    // The source's caption says "Three went up… One went down" while its own
    // view-level claim says "Two… Two stayed put". The data says 3 up, 1 down.
    render(<MovedScores rows={moved} />);
    expect(screen.getByText(/three went up, one went down\.$/i)).toBeInTheDocument();
  });

  it("moves those counts with the data", () => {
    render(<MovedScores rows={[{ capability: "x", was: 1, now: 3, why: "w" }]} />);
    expect(screen.getByText(/one went up, nothing went down\.$/i)).toBeInTheDocument();
  });

  it("mentions scores that held, and says nothing about them when none did", () => {
    render(<MovedScores rows={[{ capability: "x", was: 2, now: 2, why: "w" }]} />);
    expect(screen.getByText(/one held\.$/i)).toBeInTheDocument();
    cleanup();
    render(<MovedScores rows={moved} />);
    expect(screen.queryByText(/held\./)).not.toBeInTheDocument();
  });

  it("colours a fall with --destructive and a rise with --primary", () => {
    const { container } = render(<MovedScores rows={moved} />);
    const lines = Array.from(container.querySelectorAll("svg line[stroke-width='2.4']"));
    expect(lines).toHaveLength(4);
    expect(lines.filter((l) => l.getAttribute("stroke") === "var(--primary)")).toHaveLength(3);
    expect(lines.filter((l) => l.getAttribute("stroke") === "var(--destructive)")).toHaveLength(1);
  });

  it("states both directions in its accessible name", () => {
    render(<MovedScores rows={moved} />);
    expect(
      screen.getByRole("img", { name: "Four scores changed after the conversation: 3 up, 1 down." })
    ).toBeInTheDocument();
  });
});

describe("ElicitationRecord", () => {
  it("renders one article per parsed block, each with a stable anchor", () => {
    const { container } = render(<ElicitationRecord elicitation={record} />);
    const articles = container.querySelectorAll("article[id]");
    expect(articles).toHaveLength(13);
    expect(container.querySelector("#q1")).toBeTruthy();
    expect(container.querySelector("#q1b-q2b")).toBeTruthy();
  });

  it("renders the section headings the document's own <h3> boundaries give", () => {
    render(<ElicitationRecord elicitation={record} />);
    expect(screen.getByRole("heading", { level: 2, name: "Batch 1" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "The questions I asked closed" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "Q1 and Q6 reopened and re-answered" })
    ).toBeInTheDocument();
  });

  it("keeps the heading markup that the plain-text form drops", () => {
    // 2 of 13 carry a <strong>; rendering `heading` instead of `headingHtml`
    // would lose it silently.
    const { container } = render(<ElicitationRecord elicitation={record} />);
    expect(container.querySelectorAll("article h3 strong")).toHaveLength(2);
  });

  it("does not reprint the parsed metadata, which is already in the heading and body", () => {
    // Every parsed field is derived from text the block still renders: the 8
    // `score` strings sit inside `html`, and capability/demand/self-score are
    // parsed out of the heading. Surfacing them as chrome printed the
    // document twice — caught by a test query finding two matches.
    render(<ElicitationRecord elicitation={record} />);
    expect(screen.getAllByText("Score: 2, provisional. THIN for the question asked.")).toHaveLength(1);
    expect(screen.getAllByText(/Self-scored 3\./)).toHaveLength(1);
    expect(screen.queryByText("Includes your answer quoted verbatim.")).not.toBeInTheDocument();
  });

  it("renders each block as exactly a heading plus its body", () => {
    const { container } = render(<ElicitationRecord elicitation={record} />);
    for (const article of container.querySelectorAll("article[id]")) {
      expect(article.children).toHaveLength(2);
      expect(article.children[0].tagName).toBe("H3");
    }
  });

  it("summarises the record's shape where that adds information rather than repeating it", () => {
    render(<ElicitationRecord elicitation={record} />);
    expect(
      screen.getByText("13 entries across 3 passes. 4 quote your answer verbatim; 8 record a score.")
    ).toBeInTheDocument();
  });

  it("renders the three narrative blocks as blocks, not as malformed questions", () => {
    render(<ElicitationRecord elicitation={record} />);
    expect(
      screen.getByRole("heading", {
        level: 3,
        name: "The answer that actually matters landed under the wrong question",
      })
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Scores set by this pass" })).toBeInTheDocument();
  });

  it("offers an index whose every link resolves to a block on the page", () => {
    const { container } = render(<ElicitationRecord elicitation={record} />);
    const links = Array.from(
      container.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Jump to a question"] a')
    );
    expect(links).toHaveLength(13);
    for (const a of links) {
      const id = (a.getAttribute("href") ?? "").slice(1);
      expect(container.querySelector(`[id="${id}"]`)).toBeTruthy();
    }
  });

  it("renders the preamble and the one section lead that exists", () => {
    render(<ElicitationRecord elicitation={record} />);
    expect(screen.getByText(/Capability is scored from these answers/)).toBeInTheDocument();
    expect(screen.getByText(/Coverage is sufficient for the top determination/)).toBeInTheDocument();
  });
});
