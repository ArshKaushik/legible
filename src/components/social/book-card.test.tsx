// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPatch, type Patch } from "@/lib/db/patch";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { Book } from "@/lib/social";
import { BookCard } from "./book-card";

// Applies patches through the real reducer — a static `DEFAULT_STATE` mock
// would revert the optimistic "1 of 3" back to "0 of 3" the instant it
// resolves, since the resolved state never actually reflects the click.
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

const BOOK: Book = {
  id: "noessel",
  order: 1,
  title: "Designing Agentive Technology",
  sub: "AI That Works for People",
  author: "Christopher Noessel",
  year: 2017,
  pub: "Rosenfeld Media",
  chapters: 3,
  why: "Start here.",
  angle: "Noessel called it AGENTIVE.",
  look_for: "Handing control back to a person.",
  years_old: 9,
};

describe("BookCard", () => {
  it("shows order, title, byline and prose", () => {
    render(<BookCard book={BOOK} />);
    expect(screen.getByText("Designing Agentive Technology")).toBeInTheDocument();
    expect(screen.getByText("1.")).toBeInTheDocument();
    expect(screen.getByText(/AI That Works for People/)).toBeInTheDocument();
    expect(screen.getByText(/Christopher Noessel/)).toBeInTheDocument();
    expect(screen.getByText(/9 years old/)).toBeInTheDocument();
    expect(screen.getByText("Start here.")).toBeInTheDocument();
    expect(screen.getByText("Noessel called it AGENTIVE.")).toBeInTheDocument();
    expect(screen.getByText(/Handing control back to a person\./)).toBeInTheDocument();
  });

  it("omits the sub-title separator when there is no sub-title", () => {
    render(<BookCard book={{ ...BOOK, sub: null }} />);
    expect(screen.queryByText(/AI That Works for People/)).not.toBeInTheDocument();
    expect(screen.getByText(/^Christopher Noessel/)).toBeInTheDocument();
  });

  it("the posted count starts at 0 and increases as chapters are toggled", async () => {
    render(<BookCard book={BOOK} />);
    expect(screen.getByText(/^0 of 3 posted/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Chapter 1, not posted" }));
    await waitFor(() => expect(screen.getByText(/^1 of 3 posted/)).toBeInTheDocument());
  });
});
