// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { Idea, Pillar } from "@/lib/social";
import { IdeaSheet } from "./idea-sheet";

// Same reason every job-board sheet test mocks this: the server action
// imports the `server-only` barrel, which is real in the app (the RSC
// boundary handles it) but throws under vitest, and a component test must
// never touch the real database.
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

const PILLARS: Record<string, Pillar> = { A: { name: "The data you have", note: "Costs minutes." } };

const IDEA: Idea = {
  id: "a1",
  pillar: "A",
  mins: 15,
  repeat: false,
  platform: ["linkedin", "x"],
  title: "An idea worth posting",
  source: "The harvest",
  closes: "Nothing directly.",
  why: "Because the number is airtight.",
  companies: [],
  li: "The LinkedIn draft.",
  x: "The X draft.",
  chars_li: 20,
  chars_x: 15,
};

describe("IdeaSheet", () => {
  it("renders nothing when idea is null", () => {
    render(
      <IdeaSheet idea={null} pillars={PILLARS} initialTab="li" onOpenChange={() => {}} />
    );
    expect(screen.queryByText("An idea worth posting")).not.toBeInTheDocument();
  });

  it("shows the title and the status action in the header", () => {
    render(
      <IdeaSheet idea={IDEA} pillars={PILLARS} initialTab="li" onOpenChange={() => {}} />
    );
    const header = document.querySelector('[data-slot="sheet-header"]')!;
    expect(header).toHaveTextContent("An idea worth posting");
    expect(header.querySelector("button")).toHaveTextContent("mark as posted");
  });

  it("the status action survives switching tabs — proof it lives in the header, not a tab body", async () => {
    render(
      <IdeaSheet idea={IDEA} pillars={PILLARS} initialTab="li" onOpenChange={() => {}} />
    );
    await userEvent.click(screen.getByRole("tab", { name: "Why" }));
    const header = document.querySelector('[data-slot="sheet-header"]')!;
    expect(header.querySelector("button")).toHaveTextContent("mark as posted");
    // And there is exactly one — no per-tab duplicate copy.
    expect(screen.getAllByText(/mark as posted/i)).toHaveLength(1);
  });

  it("an idea with no X draft shows the stated reason on the X tab, not a blank panel", async () => {
    render(
      <IdeaSheet
        idea={{ ...IDEA, x: "" }}
        pillars={PILLARS}
        initialTab="li"
        onOpenChange={() => {}}
      />
    );
    await userEvent.click(screen.getByRole("tab", { name: "X" }));
    expect(screen.getByText("No X version. This one needs the length.")).toBeInTheDocument();
  });

  it("an idea with no LinkedIn draft names THAT tab, not the prototype's hardcoded 'No X version'", async () => {
    // Bug #144: a user-added idea can have a blank `li` (the add-idea dialog
    // makes it optional), which the prototype's own hardcoded wording never
    // anticipated — it assumed only `x` could ever be empty.
    render(
      <IdeaSheet
        idea={{ ...IDEA, li: "", mine: true }}
        pillars={PILLARS}
        initialTab="why"
        onOpenChange={() => {}}
      />
    );
    await userEvent.click(screen.getByRole("tab", { name: "LinkedIn" }));
    expect(
      screen.getByText("No LinkedIn version. This one needs the length.")
    ).toBeInTheDocument();
  });

  it("flags a draft over its platform's character limit", async () => {
    render(
      <IdeaSheet
        idea={{ ...IDEA, x: "x".repeat(281) }}
        pillars={PILLARS}
        initialTab="li"
        onOpenChange={() => {}}
      />
    );
    await userEvent.click(screen.getByRole("tab", { name: "X" }));
    expect(screen.getByText(/over the 280 X post limit/)).toBeInTheDocument();
  });

  it("shows the de-identified banner only when the idea is flagged, on the Why tab", async () => {
    const { rerender } = render(
      <IdeaSheet
        idea={{ ...IDEA, deident: true }}
        pillars={PILLARS}
        initialTab="why"
        onOpenChange={() => {}}
      />
    );
    expect(screen.getByText(/De-identified\./)).toBeInTheDocument();

    rerender(
      <IdeaSheet idea={IDEA} pillars={PILLARS} initialTab="why" onOpenChange={() => {}} />
    );
    expect(screen.queryByText(/De-identified\./)).not.toBeInTheDocument();
  });

  it("shows a template warning on li/x only when the idea is flagged", () => {
    render(
      <IdeaSheet
        idea={{ ...IDEA, template: true }}
        pillars={PILLARS}
        initialTab="li"
        onOpenChange={() => {}}
      />
    );
    expect(screen.getByText(/Template\./)).toBeInTheDocument();
  });

  it("switching to a different idea resets to ITS OWN initial tab, not the previous idea's", () => {
    const other: Idea = { ...IDEA, id: "a2", title: "Second idea", li: "", x: "" };
    const { rerender } = render(
      <IdeaSheet idea={IDEA} pillars={PILLARS} initialTab="li" onOpenChange={() => {}} />
    );
    expect(screen.getByRole("tab", { name: "LinkedIn" })).toHaveAttribute("data-active");

    rerender(
      <IdeaSheet idea={other} pillars={PILLARS} initialTab="why" onOpenChange={() => {}} />
    );
    expect(screen.getByRole("tab", { name: "Why" })).toHaveAttribute("data-active");
  });
});
