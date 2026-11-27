// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPatch, type Patch } from "@/lib/db/patch";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { Idea, Week } from "@/lib/social";
import { WeekRow } from "./week-row";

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

afterEach(() => {
  cleanup();
  applyStatePatches.mockClear();
  serverState = DEFAULT_STATE;
});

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

const WEEK: Week = {
  n: 1,
  move: "M1 labelling pass",
  big: "a1",
  light: "d4",
  check: "Resume returns hits for fintech and remittance",
};

const BIG = idea({ id: "a1", title: "The big idea" });
const LIGHT = idea({ id: "d4", title: "The light idea" });

function renderRow(props?: Partial<React.ComponentProps<typeof WeekRow>>, onUrlUpdate = vi.fn()) {
  const utils = rtlRender(
    <WeekRow week={WEEK} bigIdea={BIG} lightIdea={LIGHT} {...props} />,
    {
      wrapper: ({ children }) => (
        <NuqsTestingAdapter hasMemory onUrlUpdate={onUrlUpdate}>
          <StatusProvider initialState={DEFAULT_STATE}>{children}</StatusProvider>
        </NuqsTestingAdapter>
      ),
    }
  );
  return { ...utils, onUrlUpdate };
}

describe("WeekRow", () => {
  it("shows the move, checkpoint, and both post titles", () => {
    renderRow();
    expect(screen.getByText("M1 labelling pass")).toBeInTheDocument();
    expect(screen.getByText(/Resume returns hits for fintech/)).toBeInTheDocument();
    expect(screen.getByText("The big idea")).toBeInTheDocument();
    expect(screen.getByText("The light idea")).toBeInTheDocument();
  });

  it("omits a post entirely when its idea is missing, rather than a broken link", () => {
    renderRow({ lightIdea: undefined });
    expect(screen.queryByText(/Light:/)).not.toBeInTheDocument();
    expect(screen.getByText(/Substantial:/)).toBeInTheDocument();
  });

  it("clicking a post title sets the shared `idea` URL param", async () => {
    const { onUrlUpdate } = renderRow();
    await userEvent.click(screen.getByText("The big idea"));
    await waitFor(() =>
      expect(onUrlUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ searchParams: expect.any(URLSearchParams) })
      )
    );
    const lastCall = onUrlUpdate.mock.calls.at(-1)![0];
    expect(lastCall.searchParams.get("idea")).toBe("a1");
  });

  it("toggling shipped dispatches week.set with only `shipped`, not a `result` it would clobber", async () => {
    renderRow();
    await userEvent.click(screen.getByRole("button", { name: "Mark shipped" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Shipped" })).toBeInTheDocument()
    );
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "week.set", week: "1", shipped: true },
    ]);
  });

  it("editing the result on blur dispatches week.set with only `result`, preserving shipped", async () => {
    renderRow();
    await userEvent.click(screen.getByRole("button", { name: "Mark shipped" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Shipped" })).toBeInTheDocument()
    );

    const input = screen.getByLabelText("Week 1 result");
    await userEvent.type(input, "Shipped it.");
    input.blur();

    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(2));
    expect(applyStatePatches).toHaveBeenLastCalledWith([
      { kind: "week.set", week: "1", result: "Shipped it." },
    ]);
    // The earlier `shipped: true` must still hold — this is the exact
    // clobbering `patch.ts`'s own merge semantics exist to prevent.
    expect(screen.getByRole("button", { name: "Shipped" })).toBeInTheDocument();
  });

  it("does not write on blur when the result text is unchanged", async () => {
    renderRow();
    const input = screen.getByLabelText("Week 1 result");
    input.focus();
    input.blur();
    expect(applyStatePatches).not.toHaveBeenCalled();
  });
});
