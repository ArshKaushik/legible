// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPatch, type Patch } from "@/lib/db/patch";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import { MarkPostedButton } from "./mark-posted-button";

/**
 * A mock that actually APPLIES the patches via the real (pure) reducer,
 * rather than always resolving to `DEFAULT_STATE` — the second click in
 * "flips back" below depends on the resolved state reflecting the first
 * click, or the optimistic value gets overwritten back to untouched the
 * moment the (fake) write resolves, and the second click reads the wrong
 * `posted` value. `role-sheet.test.tsx`'s simpler static-resolve mock is
 * fine there because none of its tests read a value AFTER a write resolves
 * and act on it a second time.
 */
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

const render = (ui: React.ReactElement) =>
  rtlRender(ui, {
    wrapper: ({ children }) => (
      <StatusProvider initialState={DEFAULT_STATE}>{children}</StatusProvider>
    ),
  });

afterEach(() => {
  cleanup();
  applyStatePatches.mockClear();
  serverState = DEFAULT_STATE;
});

describe("MarkPostedButton", () => {
  it("reads 'mark as posted' when untouched", () => {
    render(<MarkPostedButton id="a1" />);
    expect(screen.getByRole("button")).toHaveTextContent("Mark as posted");
  });

  it("dispatches post.set with done: true on click", async () => {
    render(<MarkPostedButton id="a1" />);
    await userEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    expect(applyStatePatches).toHaveBeenCalledWith([{ kind: "post.set", id: "a1", done: true }]);
  });

  it("flips to 'posted' once the write resolves, and back on a second click", async () => {
    render(<MarkPostedButton id="a1" />);
    await userEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(screen.getByRole("button")).toHaveTextContent("Posted"));

    await userEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(2));
    expect(applyStatePatches).toHaveBeenLastCalledWith([
      { kind: "post.set", id: "a1", done: false },
    ]);
    await waitFor(() => expect(screen.getByRole("button")).toHaveTextContent("Mark as posted"));
  });
});
