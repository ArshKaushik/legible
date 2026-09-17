// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPatch, type Patch } from "@/lib/db/patch";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import { ChapterGrid } from "./chapter-grid";

// Applies patches through the real reducer, same as mark-posted-button's own
// mock — a test that clicks a chapter, then checks a SECOND chapter's own
// state is unaffected, needs the resolved state to actually reflect the
// first write, not a static `DEFAULT_STATE` every time.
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

describe("ChapterGrid", () => {
  it("renders one button per chapter, numbered from 1, none pressed", () => {
    render(<ChapterGrid bookId="noessel" chapters={5} />);
    for (let n = 1; n <= 5; n++) {
      const btn = screen.getByRole("button", { name: `Chapter ${n}, not posted` });
      expect(btn).toHaveAttribute("aria-pressed", "false");
    }
    expect(screen.queryByRole("button", { name: /Chapter 6/ })).not.toBeInTheDocument();
  });

  it("toggles one chapter to posted on click, and dispatches chapter.set", async () => {
    render(<ChapterGrid bookId="noessel" chapters={5} />);
    await userEvent.click(screen.getByRole("button", { name: "Chapter 3, not posted" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Chapter 3, posted" })).toBeInTheDocument()
    );
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "chapter.set", book: "noessel", chapter: 3, posted: true },
    ]);
    expect(screen.getByRole("button", { name: "Chapter 3, posted" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });

  it("toggling one chapter leaves every other chapter, and every other book, untouched", async () => {
    const { container } = render(
      <>
        <div data-testid="grid-a">
          <ChapterGrid bookId="noessel" chapters={5} />
        </div>
        <div data-testid="grid-b">
          <ChapterGrid bookId="hall" chapters={3} />
        </div>
      </>
    );
    const gridA = within(container.querySelector('[data-testid="grid-a"]')!);
    const gridB = within(container.querySelector('[data-testid="grid-b"]')!);

    await userEvent.click(gridA.getByRole("button", { name: "Chapter 2, not posted" }));
    await waitFor(() =>
      expect(gridA.getByRole("button", { name: "Chapter 2, posted" })).toBeInTheDocument()
    );

    // The same book's other chapters, and the OTHER book's identically
    // numbered chapter, must both stay untouched by one write.
    expect(gridA.getByRole("button", { name: "Chapter 1, not posted" })).toBeInTheDocument();
    expect(gridB.getByRole("button", { name: "Chapter 2, not posted" })).toBeInTheDocument();
  });

  it("clicking a posted chapter again clears it", async () => {
    render(<ChapterGrid bookId="noessel" chapters={5} />);
    await userEvent.click(screen.getByRole("button", { name: "Chapter 3, not posted" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Chapter 3, posted" })).toBeInTheDocument()
    );
    await userEvent.click(screen.getByRole("button", { name: "Chapter 3, posted" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Chapter 3, not posted" })).toBeInTheDocument()
    );
    expect(applyStatePatches).toHaveBeenLastCalledWith([
      { kind: "chapter.set", book: "noessel", chapter: 3, posted: false },
    ]);
  });
});
