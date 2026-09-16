// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "@/lib/db/schema";
import type { State } from "@/lib/db/schema";
import type { ActionResult } from "@/app/_actions/state";

const applyStatePatches = vi.fn<(input: unknown) => Promise<ActionResult>>();
vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: (input: unknown) => applyStatePatches(input),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const { StatusProvider } = await import("@/lib/use-status-store");
const { NotesField } = await import("./notes-field");

const ID = "greenhouse_1";
const noteState = (note: string): State => ({
  ...DEFAULT_STATE,
  seq: 1,
  updatedAt: "2026-09-16T10:00:00.000Z",
  jobs: { [ID]: { note, updatedAt: "2026-09-16T10:00:00.000Z" } },
});

const renderField = (initial: State = DEFAULT_STATE) =>
  render(
    <StatusProvider initialState={initial}>
      <NotesField id={ID} />
    </StatusProvider>
  );

const box = () => screen.getByRole("textbox");
const type = (value: string) => fireEvent.change(box(), { target: { value } });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

beforeEach(() => {
  applyStatePatches.mockResolvedValue({ ok: true, state: noteState("saved text") });
});

describe("NotesField", () => {
  it("seeds from the stored note", () => {
    renderField(noteState("already here"));
    expect(box()).toHaveValue("already here");
  });

  it("is empty, not undefined, for a role with no record", () => {
    renderField();
    expect(box()).toHaveValue("");
  });

  it("does NOT write on every keystroke — that would be a lock and an fsync pair each", () => {
    vi.useFakeTimers();
    renderField();
    type("a");
    type("ab");
    type("abc");
    expect(applyStatePatches).not.toHaveBeenCalled();
  });

  it("autosaves once the typing settles", async () => {
    vi.useFakeTimers();
    renderField();
    type("abc");
    await act(async () => {
      vi.advanceTimersByTime(800);
    });
    expect(applyStatePatches).toHaveBeenCalledTimes(1);
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "job.note", id: ID, note: "abc" },
    ]);
  });

  it("debounces to the LAST value, not an intermediate one", async () => {
    vi.useFakeTimers();
    renderField();
    type("a");
    await act(async () => {
      vi.advanceTimersByTime(400); // less than the debounce
    });
    type("ab");
    await act(async () => {
      vi.advanceTimersByTime(800);
    });
    expect(applyStatePatches).toHaveBeenCalledTimes(1);
    expect(applyStatePatches).toHaveBeenCalledWith([{ kind: "job.note", id: ID, note: "ab" }]);
  });

  it("flushes on blur rather than making you wait out the debounce", async () => {
    renderField();
    type("typed then tabbed away");
    await act(async () => {
      fireEvent.blur(box());
    });
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "job.note", id: ID, note: "typed then tabbed away" },
    ]);
  });

  it("flushes on unmount — closing the sheet mid-sentence must not lose it", async () => {
    vi.useFakeTimers();
    const { unmount } = renderField();
    type("half a thought");
    // Unmount well inside the debounce window, the way closing a sheet does.
    await act(async () => {
      vi.advanceTimersByTime(100);
      unmount();
    });
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "job.note", id: ID, note: "half a thought" },
    ]);
  });

  it("does not write on unmount when nothing was typed", async () => {
    const { unmount } = renderField(noteState("untouched note"));
    await act(async () => {
      unmount();
    });
    expect(applyStatePatches).not.toHaveBeenCalled();
  });

  it("shows saving/saved so the autosave is not a silent promise", async () => {
    vi.useFakeTimers();
    renderField(noteState("stored"));
    expect(screen.getByText("saved")).toBeInTheDocument();
    type("stored and edited");
    expect(screen.getByText("saving…")).toBeInTheDocument();
  });

  it("clears a note with an empty string, which the reducer turns into a delete", async () => {
    renderField(noteState("to be cleared"));
    type("");
    await act(async () => {
      fireEvent.blur(box());
    });
    // `patch.ts` treats "" as "cleared" and deletes the field — the UI must
    // send it rather than skipping the write and leaving the old note.
    expect(applyStatePatches).toHaveBeenCalledWith([{ kind: "job.note", id: ID, note: "" }]);
  });
});
