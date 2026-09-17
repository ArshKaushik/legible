// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPatch, type Patch } from "@/lib/db/patch";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import { MoveCheckbox } from "./move-checkbox";

// Same pattern as `mark-posted-button.test.tsx`: applies patches through the
// real reducer so a resolved write is reflected in the next read, not just
// the optimistic value.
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

describe("MoveCheckbox", () => {
  it("is unchecked when the move has no state yet", () => {
    render(<MoveCheckbox id="M1" />);
    expect(screen.getByRole("checkbox", { name: "Mark M1 done" })).not.toBeChecked();
  });

  it("dispatches move.set with done: true on check", async () => {
    render(<MoveCheckbox id="M1" />);
    await userEvent.click(screen.getByRole("checkbox"));
    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    expect(applyStatePatches).toHaveBeenCalledWith([{ kind: "move.set", id: "M1", done: true }]);
  });

  it("reflects an already-done move from initial state, and unchecks on click", async () => {
    render(<MoveCheckbox id="M2" />, { ...DEFAULT_STATE, moves: { M2: true } });
    expect(screen.getByRole("checkbox")).toBeChecked();
    await userEvent.click(screen.getByRole("checkbox"));
    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    expect(applyStatePatches).toHaveBeenCalledWith([{ kind: "move.set", id: "M2", done: false }]);
  });
});
