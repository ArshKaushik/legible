// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Pillar } from "@/lib/social";
import { IdeaFilterBar } from "./idea-filter-bar";

afterEach(() => cleanup());

const PILLARS: Record<string, Pillar> = {
  A: { name: "Pillar A", note: "" },
  B: { name: "Pillar B", note: "" },
};

function renderBar(onAddIdea = () => {}) {
  return render(<IdeaFilterBar pillars={PILLARS} onAddIdea={onAddIdea} />, {
    wrapper: ({ children }) => <NuqsTestingAdapter hasMemory>{children}</NuqsTestingAdapter>,
  });
}

describe("IdeaFilterBar", () => {
  it("shows a labelled search input and every filter control", () => {
    renderBar();
    expect(screen.getByLabelText("search")).toBeInTheDocument();
    expect(screen.getByLabelText("pillar")).toBeInTheDocument();
    expect(screen.getByLabelText("platform")).toBeInTheDocument();
    expect(screen.getByLabelText("under")).toBeInTheDocument();
    expect(screen.getByText("repeatable only")).toBeInTheDocument();
    expect(screen.getByText("hide posted")).toBeInTheDocument();
  });

  it("calls onAddIdea when '+ your own idea' is clicked", async () => {
    const onAddIdea = vi.fn();
    renderBar(onAddIdea);
    await userEvent.click(screen.getByRole("button", { name: "+ your own idea" }));
    expect(onAddIdea).toHaveBeenCalledTimes(1);
  });

  it("the pillar select shows each pillar's display name, not its bare key", async () => {
    renderBar();
    await userEvent.click(screen.getByLabelText("pillar"));
    expect(await screen.findByRole("option", { name: "Pillar A" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Pillar B" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "A" })).not.toBeInTheDocument();
  });
});
