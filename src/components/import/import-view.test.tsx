// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActionResult } from "@/app/_actions/state";
import type { PendingItem } from "@/lib/import-resolve";
import type { Candidate } from "@/app/import/page";

/**
 * The resolution UI, with the two server actions mocked.
 *
 * Both are `"use server"` modules that reach the `server-only` state barrel,
 * so a real import makes this whole tree unloadable under vitest — the same
 * wall `status-select.test.tsx` hit in 9b.
 *
 * What is worth asserting here is not the markup but the three promises the
 * page makes: the old record is shown verbatim, the actor is `"import"`, and
 * the pending file is stamped only after the patches land.
 */

const applyStatePatches = vi.fn<(input: unknown, actor?: unknown) => Promise<ActionResult>>();
const markPendingResolved = vi.fn<(input: unknown) => Promise<{ ok: true; remaining: number }>>();
const routerRefresh = vi.fn();

vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: (input: unknown, actor?: unknown) => applyStatePatches(input, actor),
}));
vi.mock("@/app/_actions/import", () => ({
  markPendingResolved: (input: unknown) => markPendingResolved(input),
}));
const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a) } }));
// The rail's pending-count banner is read once in the root layout, which
// this test never mounts — `router.refresh()` is how the real page tells it
// to re-read. Asserted below rather than left implicit, since #121 was
// exactly this class of bug: a write that should have updated something it
// visibly didn't.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: routerRefresh }),
}));

const { ImportView } = await import("./import-view");

const CANDIDATES: Record<string, Candidate> = {
  greenhouse_2: {
    id: "greenhouse_2",
    co: "Brex",
    t: "Staff Product Designer",
    loc: "San Francisco",
    workplace: "hybrid",
    postedISO: "2026-08-20",
    days: 27,
    stale: "aging",
    live: "live",
    url: "https://example.test/2",
  },
  greenhouse_3: {
    id: "greenhouse_3",
    co: "Brex",
    t: "Staff Product Designer",
    loc: "New York",
    workplace: "onsite",
    postedISO: "2026-09-01",
    days: 15,
    stale: null,
    live: "live",
    url: "https://example.test/3",
  },
};

const item = (over: Partial<PendingItem> = {}): PendingItem => ({
  kind: "ambiguous",
  oldKey: "brex|staff product designer",
  record: { status: "interested" },
  candidates: ["greenhouse_2", "greenhouse_3"],
  resolvedAt: null,
  resolvedTo: null,
  ...over,
});

const view = (items: PendingItem[], unreadable: string | null = null) =>
  render(<ImportView items={items} candidates={CANDIDATES} unreadable={unreadable} />);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  applyStatePatches.mockResolvedValue({ ok: true, state: null as never });
  markPendingResolved.mockResolvedValue({ ok: true, remaining: 0 });
});

describe("what it shows", () => {
  it("shows the old note in full — it is what says which req you meant", () => {
    const note =
      "Recruiter emailed about the New York opening specifically, said the SF one " +
      "is a different team and already has an offer out. Follow up with her, not " +
      "the general careers inbox.";
    view([item({ record: { status: "interested", note } })]);
    // Truncating this is the one thing that would make the question
    // unanswerable, so it is asserted whole rather than by prefix.
    expect(screen.getByText(note)).toBeInTheDocument();
  });

  it("shows what distinguishes the candidates, not just their ids", () => {
    view([item()]);
    expect(screen.getByText("San Francisco")).toBeInTheDocument();
    expect(screen.getByText("New York")).toBeInTheDocument();
    expect(screen.getByText(/Posted 20 Aug 2026/)).toBeInTheDocument();
    expect(screen.getByText("greenhouse_3")).toBeInTheDocument();
  });

  it("offers an unmatched record only a discard — there is nothing to attach it to", () => {
    view([item({ kind: "unmatched", candidates: [] })]);
    expect(screen.queryByRole("button", { name: "This one" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Discard/ })).toBeInTheDocument();
  });

  it("says nothing was imported when the file is absent", () => {
    view([], "no-file");
    expect(screen.getByText("Nothing imported yet")).toBeInTheDocument();
  });

  it("reports an unreadable file instead of pretending it is empty", () => {
    view([], "could not read database/import-pending.json: EACCES");
    expect(screen.getByText(/EACCES/)).toBeInTheDocument();
  });

  it("counts an already-resolved item as done rather than asking again", () => {
    view([item({ resolvedAt: "2026-09-16T09:00:00.000Z", resolvedTo: ["greenhouse_3"] })]);
    expect(screen.getByText("Everything is placed")).toBeInTheDocument();
  });
});

describe("the fan-out button", () => {
  it("is enabled for a bare non-committal status", () => {
    view([item({ record: { status: "interested" } })]);
    expect(screen.getByRole("button", { name: /All 2 of them/ })).toBeEnabled();
  });

  it("is disabled, with a reason, for a committal status", () => {
    view([item({ record: { status: "applied", applied: "2026-08-03" } })]);
    expect(screen.getByRole("button", { name: /All 2 of them/ })).toBeDisabled();
    expect(screen.getByText(/carries a date or a note/)).toBeInTheDocument();
  });

  it("is disabled for a safe status once a note is attached", () => {
    view([item({ record: { status: "interested", note: "the NY one" } })]);
    expect(screen.getByRole("button", { name: /All 2 of them/ })).toBeDisabled();
  });
});

describe("what it writes", () => {
  it("writes to one candidate as the import actor, then stamps the file", async () => {
    view([item({ record: { status: "interested" } })]);
    await userEvent.click(screen.getAllByRole("button", { name: "This one" })[0]);

    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    const [patches, actor] = applyStatePatches.mock.calls[0];
    // `"import"` rather than `"ui"`: this is the migration finishing, not
    // something clicked on the board months later.
    expect(actor).toBe("import");
    expect(patches).toEqual([
      {
        kind: "import.resolve",
        oldKey: "brex|staff product designer",
        assignTo: ["greenhouse_2"],
      },
      { kind: "job.status", id: "greenhouse_2", status: "interested" },
    ]);
    await waitFor(() =>
      expect(markPendingResolved).toHaveBeenCalledWith({
        oldKey: "brex|staff product designer",
        assignTo: ["greenhouse_2"],
      })
    );
    // The rail's banner count is read once in the layout, which never
    // re-renders on a normal navigation — without this the banner would
    // still say "N still need a home" after N reached zero.
    await waitFor(() => expect(routerRefresh).toHaveBeenCalledTimes(1));
  });

  it("fans out to every candidate when asked", async () => {
    view([item({ record: { status: "save-later" } })]);
    await userEvent.click(screen.getByRole("button", { name: /All 2 of them/ }));

    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    expect(applyStatePatches.mock.calls[0][0]).toEqual([
      {
        kind: "import.resolve",
        oldKey: "brex|staff product designer",
        assignTo: ["greenhouse_2", "greenhouse_3"],
      },
      { kind: "job.status", id: "greenhouse_2", status: "save-later" },
      { kind: "job.status", id: "greenhouse_3", status: "save-later" },
    ]);
  });

  it("logs a discard but writes no job state", async () => {
    view([item()]);
    await userEvent.click(screen.getByRole("button", { name: /None, discard/ }));

    await waitFor(() => expect(applyStatePatches).toHaveBeenCalledTimes(1));
    expect(applyStatePatches.mock.calls[0][0]).toEqual([
      { kind: "import.resolve", oldKey: "brex|staff product designer", assignTo: [] },
    ]);
  });

  it("does NOT stamp the file when the patches fail", async () => {
    applyStatePatches.mockResolvedValue({ ok: false, code: "locked", message: "the lock timed out" });
    view([item()]);
    await userEvent.click(screen.getAllByRole("button", { name: "This one" })[0]);

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    // A stamped entry with no state behind it is a record that lies about
    // what happened, and the question would be lost rather than re-asked.
    expect(markPendingResolved).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button", { name: "This one" })).toHaveLength(2);
    // Nothing changed on disk, so there is nothing for the banner to learn.
    expect(routerRefresh).not.toHaveBeenCalled();
  });

  it("keeps the item resolved when only the stamp fails, and says so", async () => {
    markPendingResolved.mockResolvedValue({
      ok: false,
      message: "could not write the pending file",
    } as never);
    view([item()]);
    await userEvent.click(screen.getAllByRole("button", { name: "This one" })[0]);

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(toastError.mock.calls[0][1]).toMatchObject({
      description: expect.stringContaining("statuses were saved"),
    });
  });

  it("removes a resolved item from the list without a reload", async () => {
    view([item()]);
    await userEvent.click(screen.getAllByRole("button", { name: "This one" })[0]);
    await waitFor(() => expect(screen.getByText("Everything is placed")).toBeInTheDocument());
  });
});
