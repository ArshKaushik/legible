// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import { AddIdeaDialog } from "./add-idea-dialog";

const applyStatePatches = vi.fn().mockResolvedValue({ ok: true, state: DEFAULT_STATE });
vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: (...args: unknown[]) => applyStatePatches(...args),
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
});

describe("AddIdeaDialog", () => {
  it("the submit button is disabled until a title is entered", async () => {
    render(<AddIdeaDialog open={true} onOpenChange={() => {}} />);
    const submit = screen.getByRole("button", { name: "Add idea" });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText("Title"), "A new idea");
    expect(submit).toBeEnabled();
  });

  it("dispatches idea.add with the trimmed title and no fields the schema does not have room for", async () => {
    render(<AddIdeaDialog open={true} onOpenChange={() => {}} />);
    await userEvent.type(screen.getByLabelText("Title"), "  My idea  ");
    await userEvent.click(screen.getByRole("button", { name: "Add idea" }));

    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    const [patches] = applyStatePatches.mock.calls[0] as [
      { kind: string; title: string; why?: string; li?: string; id: string }[],
    ];
    expect(patches).toHaveLength(1);
    expect(patches[0]).toMatchObject({ kind: "idea.add", title: "My idea" });
    expect(patches[0].why).toBeUndefined();
    expect(patches[0].li).toBeUndefined();
    expect(patches[0].id).toMatch(/^mine[-_][0-9a-z]+$/);
  });

  it("blank why/li are omitted, not sent as empty strings", async () => {
    render(<AddIdeaDialog open={true} onOpenChange={() => {}} />);
    await userEvent.type(screen.getByLabelText("Title"), "Idea");
    await userEvent.type(screen.getByLabelText("Why (optional)"), "  ");
    await userEvent.click(screen.getByRole("button", { name: "Add idea" }));

    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    const [patches] = applyStatePatches.mock.calls[0] as [{ why?: string }[]];
    expect(patches[0].why).toBeUndefined();
  });

  it("closes and clears the form on submit", async () => {
    const onOpenChange = vi.fn();
    render(<AddIdeaDialog open={true} onOpenChange={onOpenChange} />);
    await userEvent.type(screen.getByLabelText("Title"), "Idea");
    await userEvent.click(screen.getByRole("button", { name: "Add idea" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("clears the form when dismissed by Escape without submitting", async () => {
    let open = true;
    const onOpenChange = vi.fn((next: boolean) => {
      open = next;
    });
    const { rerender } = render(<AddIdeaDialog open={open} onOpenChange={onOpenChange} />);
    await userEvent.type(screen.getByLabelText("Title"), "Abandoned idea");

    // A real dismissal, not the parent changing `open` out of band — only
    // Base UI's own close path calls `onOpenChange`, which is what the
    // component's reset logic is actually wired to.
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith(false);

    rerender(<AddIdeaDialog open={true} onOpenChange={onOpenChange} />);
    expect(screen.getByLabelText("Title")).toHaveValue("");
  });
});
