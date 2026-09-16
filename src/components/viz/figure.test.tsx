// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Figure } from "./figure";

/**
 * The shared frame every chart and diagram renders through — and, as of
 * 13b, the one place the "table view behind a disclosure" accessibility
 * requirement is implemented, so every chart gets it for free rather than
 * rebuilding it per component.
 */

afterEach(() => cleanup());

describe("Figure", () => {
  it("always renders its children", () => {
    render(
      <Figure>
        <div data-testid="chart">the chart</div>
      </Figure>
    );
    expect(screen.getByTestId("chart")).toBeInTheDocument();
  });

  it("renders claim, caption and note only when given", () => {
    const { rerender } = render(
      <Figure claim="the claim" caption="the caption" note="the note">
        <div />
      </Figure>
    );
    expect(screen.getByText("the claim")).toBeInTheDocument();
    expect(screen.getByText("the caption")).toBeInTheDocument();
    expect(screen.getByText("the note")).toBeInTheDocument();

    rerender(
      <Figure>
        <div />
      </Figure>
    );
    expect(screen.queryByText("the claim")).not.toBeInTheDocument();
    expect(screen.queryByText("the caption")).not.toBeInTheDocument();
    expect(screen.queryByText("the note")).not.toBeInTheDocument();
  });

  it("renders no disclosure at all when tableView is omitted", () => {
    render(
      <Figure>
        <div />
      </Figure>
    );
    expect(screen.queryByText("View as a table")).not.toBeInTheDocument();
  });

  it("renders the table view inside a details element, collapsed by default", () => {
    const { container } = render(
      <Figure tableView={<table><tbody><tr><td>a value</td></tr></tbody></table>}>
        <div />
      </Figure>
    );
    const details = container.querySelector("details");
    expect(details).toBeInTheDocument();
    // A screen reader can still read collapsed content on request, but a
    // sighted user should not see the raw table by default — the whole
    // point of a DISCLOSURE rather than always-visible duplicate content.
    expect(details).not.toHaveAttribute("open");
    expect(screen.getByText("View as a table")).toBeInTheDocument();
    expect(screen.getByText("a value")).toBeInTheDocument();
  });

  it("the disclosure sits AFTER the chart, not before it", () => {
    // The chart is the primary content; the table is the fallback. Getting
    // the order backwards would mean a sighted user scans past a wall of
    // numbers before reaching the thing they came for.
    const { container } = render(
      <Figure tableView={<table><tbody><tr><td>table</td></tr></tbody></table>}>
        <div data-testid="chart">chart</div>
      </Figure>
    );
    const figure = container.querySelector("figure")!;
    const children = [...figure.children];
    const chartIndex = children.findIndex((el) => el.querySelector('[data-testid="chart"]') || el.getAttribute("data-testid") === "chart");
    const detailsIndex = children.findIndex((el) => el.tagName === "DETAILS");
    expect(chartIndex).toBeGreaterThanOrEqual(0);
    expect(detailsIndex).toBeGreaterThan(chartIndex);
  });
});
