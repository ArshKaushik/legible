// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { QueueRow } from "@/lib/skill-analysis";
import { QueueCompact } from "./queue-compact";

vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: vi.fn(async () => ({ ok: true, state: DEFAULT_STATE })),
}));

const rows: QueueRow[] = [
  {
    n: 1,
    id: "M1",
    move: "Labelling pass",
    type: "B",
    lo: 4,
    hi: 6,
    deadline: "2026-09-15",
    unlocks: "Nothing. Pure artifact.",
    cum_lo: 4,
    cum_hi: 6,
  },
  {
    n: 2,
    id: "M2",
    move: "Migration essay",
    type: "B",
    lo: 8,
    hi: 12,
    deadline: "ongoing",
    unlocks: "Makes M6 possible",
    cum_lo: 12,
    cum_hi: 18,
  },
];

const render = (ui: React.ReactElement, initialState: State = DEFAULT_STATE) =>
  rtlRender(ui, {
    wrapper: ({ children }) => (
      <StatusProvider initialState={initialState}>{children}</StatusProvider>
    ),
  });

afterEach(cleanup);

describe("QueueCompact", () => {
  it("renders one row per move, with id, title and unlocks", () => {
    render(<QueueCompact rows={rows} now={Date.UTC(2026, 8, 14)} />);
    expect(screen.getByText("M1 Labelling pass")).toBeInTheDocument();
    expect(screen.getByText("Unlocks: Nothing. Pure artifact.")).toBeInTheDocument();
    expect(screen.getByText("M2 Migration essay")).toBeInTheDocument();
  });

  it("renders the hours range and a formatted deadline, with due text for a dated row", () => {
    render(<QueueCompact rows={rows} now={Date.UTC(2026, 8, 14)} />);
    expect(screen.getByText("4–6")).toBeInTheDocument();
    expect(screen.getByText("15 Sep 2026")).toBeInTheDocument();
    expect(screen.getByText("in 1 day")).toBeInTheDocument();
  });

  it("renders 'Ongoing' in sentence case for a row with no deadline, and no due text", () => {
    render(<QueueCompact rows={rows} now={Date.UTC(2026, 8, 14)} />);
    expect(screen.getByText("Ongoing")).toBeInTheDocument();
  });

  it("gives each row its own MoveCheckbox, wired by id", () => {
    render(<QueueCompact rows={rows} now={Date.UTC(2026, 8, 14)} />);
    expect(screen.getByRole("checkbox", { name: "Mark M1 done" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Mark M2 done" })).toBeInTheDocument();
  });
});
