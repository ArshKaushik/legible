// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GapSplit } from "./gap-split";

afterEach(cleanup);

describe("GapSplit", () => {
  it("renders both percentages and the legibility capability count", () => {
    render(<GapSplit legibilityShare={70} capabilityShare={30} legibilityCount={12} />);
    expect(screen.getByText("70%")).toBeInTheDocument();
    expect(screen.getByText("30%")).toBeInTheDocument();
    expect(screen.getByText(/12 capabilities you can already do/)).toBeInTheDocument();
  });

  it("exposes an aria-label naming both shares — this is a diagram, not decoration", () => {
    render(<GapSplit legibilityShare={70} capabilityShare={30} legibilityCount={12} />);
    expect(
      screen.getByRole("img", {
        name: "70% of gap mass is bound by legibility across 12 capabilities; 30% is bound by capability.",
      })
    ).toBeInTheDocument();
  });

  it("sizes each segment's flexGrow to its own share, so the split is proportional", () => {
    render(<GapSplit legibilityShare={70} capabilityShare={30} legibilityCount={12} />);
    const legibility = screen.getByText("70%").closest("div");
    const capability = screen.getByText("30%").closest("div");
    expect(legibility).toHaveStyle({ flexGrow: "70" });
    expect(capability).toHaveStyle({ flexGrow: "30" });
  });
});
