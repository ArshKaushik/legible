// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPatch, type Patch } from "@/lib/db/patch";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import { CheckpointToggle } from "./checkpoint-toggle";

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

const pressed = (name: string) =>
  screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("CheckpointToggle", () => {
  it("starts with neither option pressed — a checkpoint has a third, unjudged state", () => {
    render(<CheckpointToggle monthKey="2026-09" />);
    expect(pressed("Passed")).toBe("false");
    expect(pressed("Missed")).toBe("false");
  });

  it("writes check.set with the YYYY-MM key, never a display label", () => {
    render(<CheckpointToggle monthKey="2026-09" />);
    return userEvent.click(screen.getByRole("button", { name: "Passed" })).then(async () => {
      await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
      expect(applyStatePatches).toHaveBeenCalledWith([
        { kind: "check.set", month: "2026-09", value: "pass" },
      ]);
    });
  });

  it("clicking the OTHER option switches to it", async () => {
    render(<CheckpointToggle monthKey="2026-09" />, {
      ...DEFAULT_STATE,
      checks: { "2026-09": "pass" },
    });
    expect(pressed("Passed")).toBe("true");

    await userEvent.click(screen.getByRole("button", { name: "Missed" }));
    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "check.set", month: "2026-09", value: "fail" },
    ]);
  });

  it("clicking the ACTIVE option clears the month with null — not a radio group", async () => {
    // `dashboard.html:4245` — `if (state.checks[m.m] === pair[0]) delete
    // state.checks[m.m]`. This is the behaviour a radio group cannot express,
    // and the reducer already supports it: `check.set` with a null value
    // deletes the key rather than storing false.
    render(<CheckpointToggle monthKey="2026-12" />, {
      ...DEFAULT_STATE,
      checks: { "2026-12": "fail" },
    });
    expect(pressed("Missed")).toBe("true");

    await userEvent.click(screen.getByRole("button", { name: "Missed" }));
    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "check.set", month: "2026-12", value: null },
    ]);
    await waitFor(() => expect(pressed("Missed")).toBe("false"));
  });

  it("the cleared month is absent from state, not stored as false", async () => {
    serverState = { ...DEFAULT_STATE, checks: { "2026-12": "fail" } };
    render(<CheckpointToggle monthKey="2026-12" />, serverState);
    await userEvent.click(screen.getByRole("button", { name: "Missed" }));
    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    expect(serverState.checks).toEqual({});
  });

  it("only touches its own month", async () => {
    render(<CheckpointToggle monthKey="2027-01" />, {
      ...DEFAULT_STATE,
      checks: { "2026-09": "pass" },
    });
    // A sibling month being set must not press this one's buttons.
    expect(pressed("Passed")).toBe("false");
    await userEvent.click(screen.getByRole("button", { name: "Passed" }));
    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "check.set", month: "2027-01", value: "pass" },
    ]);
  });
});
