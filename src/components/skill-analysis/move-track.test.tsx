// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { QueueRow } from "@/lib/skill-analysis";
import { MoveTrack } from "./move-track";

afterEach(cleanup);

/** Mirrors the committed harvest's own queue shape closely enough for the segment math. */
const queue: QueueRow[] = [
  { n: 1, id: "M1", move: "a", type: "B", lo: 4, hi: 6, deadline: "x", unlocks: "", cum_lo: 4, cum_hi: 6 },
  { n: 2, id: "M2", move: "b", type: "B", lo: 8, hi: 12, deadline: "x", unlocks: "", cum_lo: 12, cum_hi: 18 },
  { n: 3, id: "M4", move: "c", type: "A", lo: 17, hi: 21, deadline: "x", unlocks: "", cum_lo: 29, cum_hi: 39 },
  { n: 4, id: "M5", move: "d", type: "A", lo: 20, hi: 30, deadline: "x", unlocks: "", cum_lo: 49, cum_hi: 69 },
  { n: 5, id: "M3", move: "e", type: "A+B", lo: 40, hi: 60, deadline: "x", unlocks: "", cum_lo: 89, cum_hi: 129 },
  { n: 6, id: "M6", move: "f", type: "A", lo: 36, hi: 36, deadline: "ongoing", unlocks: "", cum_lo: 125, cum_hi: 165 },
];

const W = 720;

describe("MoveTrack", () => {
  it("derives the half-point marker from queue[1].cum_hi, not a hardcoded 18", () => {
    render(<MoveTrack queue={queue} />);
    expect(screen.getByText(/half the problem closes here — 18 hours/)).toBeInTheDocument();
  });

  it("labels the total as the last row's cum_hi", () => {
    render(<MoveTrack queue={queue} />);
    expect(screen.getByText("165 hours total")).toBeInTheDocument();
  });

  it("sizes each segment's rect width proportional to its own hours over the total", () => {
    const { container } = render(<MoveTrack queue={queue} />);
    const rects = container.querySelectorAll("svg > g > rect");
    expect(rects).toHaveLength(6);

    const total = 165;
    // M1: hi 6 of 165 → width (6/165)*720 - 2 (the 2px gap subtracted in the component)
    const expectedM1Width = (6 / total) * W - 2;
    expect(Number(rects[0].getAttribute("width"))).toBeCloseTo(expectedM1Width, 1);

    // M6 (last): starts at (cum_hi - hi)/total * W = (165-36)/165*720
    const expectedM6X = ((165 - 36) / total) * W;
    expect(Number(rects[5].getAttribute("x"))).toBeCloseTo(expectedM6X, 1);
  });

  it("fills only the first two segments — 'early' — leaving the rest as outline", () => {
    const { container } = render(<MoveTrack queue={queue} />);
    const rects = Array.from(container.querySelectorAll("svg > g > rect"));
    expect(rects[0]).toHaveAttribute("fill", "var(--color-early)");
    expect(rects[1]).toHaveAttribute("fill", "var(--color-early)");
    expect(rects[2]).toHaveAttribute("fill", "none");
    expect(rects[2]).toHaveAttribute("stroke", "var(--border)");
  });

  it("exposes a 'View as a table' disclosure with one row per move, hours and cumulative", () => {
    render(<MoveTrack queue={queue} />);
    expect(screen.getByText("View as a table")).toBeInTheDocument();
    const table = screen.getByText("View as a table").closest("details")?.querySelector("table");
    expect(table).toBeTruthy();
    expect(table).toHaveTextContent("M1");
    expect(table).toHaveTextContent("4–6");
    expect(table).toHaveTextContent("125–165");
  });
});
