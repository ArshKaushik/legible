// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { MonthRow, SkillAnalysis } from "@/lib/skill-analysis";
import { ChannelTimeline } from "./channel-timeline";
import { MonthPlanRow } from "./month-plan-row";
import { PlanTimeline } from "./plan-timeline";

vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: vi.fn(async () => ({ ok: true, state: DEFAULT_STATE })),
}));

const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(process.cwd(), "database/harvest/skill-analysis.json"), "utf8")
);

afterEach(cleanup);

describe("PlanTimeline — figTimeline's three frozen literals", () => {
  it("labels the decision line from the month item, not a hardcoded string", () => {
    // The source hardcodes '15 Dec — decide whether to change tack'.
    render(<PlanTimeline months={harvest.months} />);
    expect(screen.getByText("15 Dec — decide whether to change tack")).toBeInTheDocument();
  });

  it("derives the aria-label's window ends instead of naming 2026 and 2027", () => {
    render(<PlanTimeline months={harvest.months} />);
    expect(
      screen.getByRole("img", { name: "September 2026 to February 2027, month by month." })
    ).toBeInTheDocument();
  });

  it("shows a bare month abbreviation for every column", () => {
    render(<PlanTimeline months={harvest.months} />);
    for (const abbrev of ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"]) {
      expect(screen.getByText(abbrev)).toBeInTheDocument();
    }
  });

  it("marks a truncated item with an ellipsis rather than cutting silently", () => {
    // The source slices to 15 chars with no marker, so a label reads
    // "M1 labelling pa".
    render(<PlanTimeline months={harvest.months} />);
    // At the 720px minimum a block holds 20 characters.
    expect(screen.getByText("M5 visual direction…")).toBeInTheDocument();
    // Short enough to fit: no ellipsis added.
    expect(screen.getByText("M1 labelling pass")).toBeInTheDocument();
    expect(screen.getByText("M3 first half")).toBeInTheDocument();
  });

  it("draws the last month as an outline — it is a holding month", () => {
    const { container } = render(<PlanTimeline months={harvest.months} />);
    const rects = Array.from(container.querySelectorAll("svg rect"));
    expect(rects).toHaveLength(harvest.months.length);
    expect(rects[rects.length - 1].getAttribute("fill")).toBe("none");
    expect(rects[0].getAttribute("fill")).toBe("var(--primary)");
  });

  it("omits the decision line entirely when no month mentions a reweight", () => {
    const months: MonthRow[] = [
      { m: "Sep 2026", key: "2026-09", items: ["M1 labelling pass"], check: "x" },
    ];
    render(<PlanTimeline months={months} />);
    expect(screen.queryByText(/decide whether to change tack/)).not.toBeInTheDocument();
  });
});

describe("ChannelTimeline", () => {
  const now = Date.UTC(2026, 8, 16);

  it("draws one lane per route, with its label and effort share", () => {
    render(<ChannelTimeline channels={harvest.channels} months={harvest.months} now={now} />);
    // Each route name appears twice by design: once as the SVG lane label,
    // once in the table view behind the disclosure.
    expect(screen.getAllByText("Big tech New Grad")).toHaveLength(2);
    expect(screen.getAllByText("Inbound / public building")).toHaveLength(2);
    expect(screen.getByText("35% of effort")).toBeInTheDocument();
  });

  it("gives the one route with a deadline a 'closes' stop, and only that one", () => {
    render(<ChannelTimeline channels={harvest.channels} months={harvest.months} now={now} />);
    expect(screen.getAllByText("closes")).toHaveLength(1);
  });

  it("draws the two trending routes as wedges and the rest as bars", () => {
    const { container } = render(
      <ChannelTimeline channels={harvest.channels} months={harvest.months} now={now} />
    );
    // "decaying 31% per 1-2 months" and "compounds slowly".
    expect(container.querySelectorAll("svg polygon")).toHaveLength(2);
    // Three flat lanes + the month-column rects are lines, so only lane bars
    // are rects here.
    expect(container.querySelectorAll("svg rect")).toHaveLength(3);
  });

  it("marks today and the reweight decision, both derived", () => {
    render(<ChannelTimeline channels={harvest.channels} months={harvest.months} now={now} />);
    expect(screen.getByText("today")).toBeInTheDocument();
    expect(screen.getByText("reweight decision")).toBeInTheDocument();
  });

  it("drops the today marker when the clock is outside the plotted window", () => {
    render(
      <ChannelTimeline
        channels={harvest.channels}
        months={harvest.months}
        now={Date.UTC(2030, 0, 1)}
      />
    );
    expect(screen.queryByText("today")).not.toBeInTheDocument();
    // The plan's own date still resolves — it does not depend on the clock.
    expect(screen.getByText("reweight decision")).toBeInTheDocument();
  });

  it("names the window's real ends in its accessible description", () => {
    render(<ChannelTimeline channels={harvest.channels} months={harvest.months} now={now} />);
    expect(
      screen.getByRole("img", {
        name: /5 routes to an offer, drawn against the 6-month window from September 2026 to February 2027\./,
      })
    ).toBeInTheDocument();
  });

  it("reports each lane's trend and closing month in the table view", () => {
    render(<ChannelTimeline channels={harvest.channels} months={harvest.months} now={now} />);
    expect(screen.getByText("closes — Dec 2026")).toBeInTheDocument();
    expect(screen.getByText("decaying")).toBeInTheDocument();
    expect(screen.getByText("compounding")).toBeInTheDocument();
    expect(screen.getAllByText("open past the window")).toHaveLength(4);
  });
});

describe("MonthPlanRow", () => {
  const render2 = (ui: React.ReactElement, initialState: State = DEFAULT_STATE) =>
    render(ui, {
      wrapper: ({ children }) => (
        <StatusProvider initialState={initialState}>{children}</StatusProvider>
      ),
    });

  const month = harvest.months[0];

  it("renders the month, its items and its checkpoint prose", () => {
    render2(<MonthPlanRow month={month} isCurrent={false} isFirst={false} />);
    expect(screen.getByText("Sep 2026")).toBeInTheDocument();
    expect(screen.getByText("M1 labelling pass")).toBeInTheDocument();
    expect(screen.getByText(month.check)).toBeInTheDocument();
  });

  it("flags the current month", () => {
    render2(<MonthPlanRow month={month} isCurrent isFirst={false} />);
    expect(screen.getByText("This month")).toBeInTheDocument();
  });

  it("does not flag a month that is not current", () => {
    render2(<MonthPlanRow month={month} isCurrent={false} isFirst={false} />);
    expect(screen.queryByText("This month")).not.toBeInTheDocument();
  });

  it("colours the checkpoint rule by live state — destructive only on a miss", () => {
    const { container } = render2(
      <MonthPlanRow month={month} isCurrent={false} isFirst={false} />,
      { ...DEFAULT_STATE, checks: { "2026-09": "fail" } }
    );
    expect(container.innerHTML).toContain("border-destructive");
  });

  it("uses a neutral emphasis for a pass — --success stays reserved for `offer`", () => {
    const { container } = render2(
      <MonthPlanRow month={month} isCurrent={false} isFirst={false} />,
      { ...DEFAULT_STATE, checks: { "2026-09": "pass" } }
    );
    expect(container.innerHTML).toContain("border-foreground");
    expect(container.innerHTML).not.toContain("success");
  });

  it("carries its own month's toggle, keyed on the schema-safe form", () => {
    render2(<MonthPlanRow month={month} isCurrent={false} isFirst={false} />);
    expect(screen.getByRole("button", { name: "Passed" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Missed" })).toBeInTheDocument();
  });
});
