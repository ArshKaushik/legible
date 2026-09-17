// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { Idea, Week } from "@/lib/social";
import { WeeksView } from "./weeks-view";

vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: vi.fn().mockResolvedValue({ ok: true, state: DEFAULT_STATE }),
}));

afterEach(() => cleanup());

const idea = (o: Partial<Idea> & { id: string; title: string }): Idea => ({
  pillar: "A",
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

// Deliberately out of numeric order in the source array — the view must
// sort by `n`, not trust array order.
const WEEKS: Week[] = [
  { n: 2, move: "M2", big: "b1", light: "b2", check: "week two" },
  { n: 1, move: "M1", big: "a1", light: "a2", check: "week one" },
];

const IDEA_BY_ID = new Map([
  ["a1", idea({ id: "a1", title: "Week 1 substantial" })],
  ["a2", idea({ id: "a2", title: "Week 1 light" })],
  ["b1", idea({ id: "b1", title: "Week 2 substantial" })],
  ["b2", idea({ id: "b2", title: "Week 2 light" })],
]);

function render(initialState: State = DEFAULT_STATE) {
  return rtlRender(<WeeksView weeks={WEEKS} ideaById={IDEA_BY_ID} />, {
    wrapper: ({ children }) => (
      <NuqsTestingAdapter hasMemory>
        <StatusProvider initialState={initialState}>{children}</StatusProvider>
      </NuqsTestingAdapter>
    ),
  });
}

describe("WeeksView", () => {
  it("renders weeks in numeric order, not source-array order", () => {
    render();
    const numbers = screen
      .getAllByText(/^[12]$/)
      .map((el) => el.textContent);
    expect(numbers).toEqual(["1", "2"]);
  });

  it("starts at 0 of N recorded", () => {
    render();
    expect(screen.getByText("0 of 2 weeks recorded")).toBeInTheDocument();
  });

  it("counts only weeks with shipped: true, ignoring one with only a result", () => {
    render({
      ...DEFAULT_STATE,
      weeks: { "1": { shipped: true }, "2": { result: "did something" } },
    });
    expect(screen.getByText("1 of 2 weeks recorded")).toBeInTheDocument();
  });
});
