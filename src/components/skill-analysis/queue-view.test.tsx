// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPatch, type Patch } from "@/lib/db/patch";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { QueueRow } from "@/lib/skill-analysis";
import { QueueView } from "./queue-view";

let serverState: State = DEFAULT_STATE;
const applyStatePatches = vi.fn(async (patches: Patch[]) => {
  serverState = patches.reduce(
    (s, p) => applyPatch(s, p, { now: new Date().toISOString(), ref: () => "" }).next,
    serverState
  );
  return { ok: true, state: serverState };
});
vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: (...args: Parameters<typeof applyStatePatches>) => applyStatePatches(...args),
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
    deadline: "2026-09-30",
    unlocks: "Makes M6 possible",
    cum_lo: 12,
    cum_hi: 18,
  },
  {
    n: 3,
    id: "M4",
    move: "Make the MCP defensible",
    type: "A",
    lo: 17,
    hi: 21,
    deadline: "2026-10-15",
    unlocks: "Retires a liability",
    cum_lo: 29,
    cum_hi: 39,
  },
];

const render = (ui: React.ReactElement, initialState: State = DEFAULT_STATE) =>
  rtlRender(ui, {
    wrapper: ({ children }) => (
      <StatusProvider initialState={initialState}>{children}</StatusProvider>
    ),
  });

afterEach(() => {
  cleanup();
  applyStatePatches.mockClear();
  serverState = DEFAULT_STATE;
});

function bodyRowIds() {
  const body = screen.getAllByRole("rowgroup")[1];
  return within(body)
    .getAllByRole("row")
    .map((r) => within(r).getAllByRole("cell")[2].textContent);
}

describe("QueueView", () => {
  it("renders in plan order by default", () => {
    render(<QueueView rows={rows} now={Date.UTC(2026, 8, 14)} />);
    expect(bodyRowIds()).toEqual(["M1 Labelling pass", "M2 Migration essay", "M4 Make the MCP defensible"]);
  });

  it("sorts by Hours ascending on click, and reverses on a second click", async () => {
    render(<QueueView rows={rows} now={Date.UTC(2026, 8, 14)} />);
    const hoursHeader = screen.getByRole("columnheader", { name: /Hours/ });

    await userEvent.click(hoursHeader);
    expect(bodyRowIds()[0]).toBe("M1 Labelling pass"); // already the smallest lo

    await userEvent.click(hoursHeader);
    expect(bodyRowIds()[0]).toBe("M4 Make the MCP defensible"); // largest lo, descending
  });

  it("shows the 'sorted away from plan order' note only when not in plan order", async () => {
    render(<QueueView rows={rows} now={Date.UTC(2026, 8, 14)} />);
    expect(screen.queryByText(/Sorted away from plan order/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("columnheader", { name: /Hours/ }));
    expect(screen.getByText(/Sorted away from plan order/)).toBeInTheDocument();
  });

  it("starts with zero hours done and updates the live summary once a move is checked", async () => {
    render(<QueueView rows={rows} now={Date.UTC(2026, 8, 14)} />);
    expect(screen.getByText("0", { selector: "p" })).toBeInTheDocument(); // Hours done, one value when both ends are 0
    expect(screen.getByText("0 of 3")).toBeInTheDocument(); // Moves cleared

    await userEvent.click(screen.getByRole("checkbox", { name: "Mark M1 done" }));
    await waitFor(() => expect(screen.getByText("4–6", { selector: "p" })).toBeInTheDocument());
    expect(screen.getByText("1 of 3")).toBeInTheDocument();
  });

  it("keeps the closing paragraph's numbers in plan order regardless of the active sort", async () => {
    render(<QueueView rows={rows} now={Date.UTC(2026, 8, 14)} />);
    await userEvent.click(screen.getByRole("columnheader", { name: /Hours/ }));
    // rows[1] (M2, plan order) is cum_lo 12 / cum_hi 18 — must not shift to the sorted rows[1].
    expect(screen.getByText(/Half the total gap mass closes inside the first 12 to 18 hours/)).toBeInTheDocument();
  });
});
