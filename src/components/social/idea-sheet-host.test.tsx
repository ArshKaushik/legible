// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { Idea, Pillar } from "@/lib/social";
import { IdeaSheetHost } from "./idea-sheet-host";

vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: vi.fn().mockResolvedValue({ ok: true, state: DEFAULT_STATE }),
}));

afterEach(() => cleanup());

const PILLARS: Record<string, Pillar> = { A: { name: "Pillar A", note: "" } };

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

const IDEAS: Idea[] = [
  idea({ id: "a1", title: "First idea", li: "draft" }),
  idea({ id: "a2", title: "Second idea, no drafts at all" }),
];

function renderHost(searchParams?: string) {
  return rtlRender(<IdeaSheetHost ideas={IDEAS} pillars={PILLARS} />, {
    wrapper: ({ children }) => (
      <NuqsTestingAdapter hasMemory searchParams={searchParams}>
        <StatusProvider initialState={DEFAULT_STATE}>{children}</StatusProvider>
      </NuqsTestingAdapter>
    ),
  });
}

describe("IdeaSheetHost", () => {
  it("renders nothing open when the URL names no idea", () => {
    renderHost();
    expect(screen.queryByText("First idea")).not.toBeInTheDocument();
  });

  it("opens the idea the URL names", () => {
    renderHost("?idea=a1");
    expect(screen.getByText("First idea")).toBeInTheDocument();
  });

  it("an unknown idea id in the URL opens nothing, rather than throwing", () => {
    renderHost("?idea=does-not-exist");
    expect(screen.queryByText("First idea")).not.toBeInTheDocument();
    expect(screen.queryByText("Second idea, no drafts at all")).not.toBeInTheDocument();
  });

  it("defaults to the Why tab when the named idea has no li and no x", () => {
    renderHost("?idea=a2");
    expect(screen.getByRole("tab", { name: "Why" })).toHaveAttribute("data-active");
  });

  it("defaults to the LinkedIn tab when the named idea has a draft", () => {
    renderHost("?idea=a1");
    expect(screen.getByRole("tab", { name: "LinkedIn" })).toHaveAttribute("data-active");
  });
});
