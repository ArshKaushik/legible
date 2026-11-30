// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { Idea } from "@/lib/social";
import { IdeaRow } from "./idea-row";

vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: vi.fn().mockResolvedValue({ ok: true, state: DEFAULT_STATE }),
}));

const render = (ui: React.ReactElement) =>
  rtlRender(ui, {
    wrapper: ({ children }) => (
      <StatusProvider initialState={DEFAULT_STATE}>{children}</StatusProvider>
    ),
  });

afterEach(() => cleanup());

const IDEA: Idea = {
  id: "a1",
  pillar: "A",
  mins: 15,
  repeat: false,
  platform: ["linkedin", "x"],
  title: "An idea",
  source: "The harvest",
  closes: "",
  why: "Because.",
  companies: [],
  li: "draft",
  x: "draft",
  chars_li: 5,
  chars_x: 5,
};

describe("IdeaRow", () => {
  it("shows no tags for a plain idea", () => {
    render(<IdeaRow idea={IDEA} onOpen={() => {}} />);
    expect(screen.queryByText(/Repeatable/)).not.toBeInTheDocument();
    expect(screen.queryByText(/De-identified/)).not.toBeInTheDocument();
    expect(screen.queryByText(/LinkedIn only/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Your idea/)).not.toBeInTheDocument();
  });

  it("shows 'LI only' when x is empty and li is not", () => {
    render(<IdeaRow idea={{ ...IDEA, x: "" }} onOpen={() => {}} />);
    expect(screen.getByText(/LinkedIn only/)).toBeInTheDocument();
  });

  it("does not show 'LI only' when both x and li are empty — a different, if rare, case", () => {
    render(<IdeaRow idea={{ ...IDEA, x: "", li: "" }} onOpen={() => {}} />);
    expect(screen.queryByText(/LinkedIn only/)).not.toBeInTheDocument();
  });

  it("shows repeat, de-id and yours independently", () => {
    render(
      <IdeaRow idea={{ ...IDEA, repeat: true, deident: true, mine: true }} onOpen={() => {}} />
    );
    expect(screen.getByText(/Repeatable/)).toBeInTheDocument();
    expect(screen.getByText(/De-identified/)).toBeInTheDocument();
    expect(screen.getByText(/Your idea/)).toBeInTheDocument();
  });

  it("calls onOpen when clicked", async () => {
    const onOpen = vi.fn();
    render(<IdeaRow idea={IDEA} onOpen={onOpen} />);
    screen.getByRole("button").click();
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
