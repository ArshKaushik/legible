// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { Idea, Pillar } from "@/lib/social";
import { IdeaList } from "./idea-list";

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

const idea = (o: Partial<Idea> & { id: string; pillar: string; title: string }): Idea => ({
  mins: 15,
  repeat: false,
  platform: ["linkedin", "x"],
  source: "The harvest",
  closes: "",
  why: "",
  companies: [],
  li: "",
  x: "",
  chars_li: 0,
  chars_x: 0,
  ...o,
});

// Deliberately out of alphabetical order — B before A — since the whole
// point of the grouping is `Object.keys(pillars)` order, not alphabetical.
const PILLARS: Record<string, Pillar> = {
  B: { name: "Pillar B", note: "note B" },
  A: { name: "Pillar A", note: "note A" },
};

describe("IdeaList", () => {
  it("shows the empty-filter message when nothing matches", () => {
    render(<IdeaList ideas={[]} pillars={PILLARS} onOpen={() => {}} />);
    expect(screen.getByText("Nothing matches. Loosen a filter.")).toBeInTheDocument();
  });

  it("groups by pillar in the pillars map's own key order, not alphabetical", () => {
    const ideas = [
      idea({ id: "a1", pillar: "A", title: "From A" }),
      idea({ id: "b1", pillar: "B", title: "From B" }),
    ];
    render(<IdeaList ideas={ideas} pillars={PILLARS} onOpen={() => {}} />);
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(["Pillar B", "Pillar A"]);
  });

  it("skips a pillar heading entirely when nothing in the filtered set belongs to it", () => {
    const ideas = [idea({ id: "a1", pillar: "A", title: "From A" })];
    render(<IdeaList ideas={ideas} pillars={PILLARS} onOpen={() => {}} />);
    expect(screen.queryByText("Pillar B")).not.toBeInTheDocument();
    expect(screen.getByText("Pillar A")).toBeInTheDocument();
  });
});
