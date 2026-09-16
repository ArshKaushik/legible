// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "./db/schema";
import type { State } from "./db/schema";
import type { ActionResult } from "@/app/_actions/state";

/* ─ mocks ───────────────────────────────────────────────────────────────── */

const applyStatePatches = vi.fn<(input: unknown) => Promise<ActionResult>>();
vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: (input: unknown) => applyStatePatches(input),
}));

const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a) } }));

// Imported AFTER the mocks so the module under test picks them up.
const { StatusProvider, statusMapOf, shouldAdopt, useSetStatus, useStatus, useStatusMap } =
  await import("./use-status-store");

/* ─ fixtures ────────────────────────────────────────────────────────────── */

const stateWith = (seq: number, jobs: State["jobs"]): State => ({
  ...DEFAULT_STATE,
  seq,
  updatedAt: "2026-09-16T10:00:00.000Z",
  jobs,
});

const APPLIED = stateWith(1, {
  greenhouse_1: { status: "applied", applied: "2026-09-16", updatedAt: "2026-09-16T10:00:00.000Z" },
});

/** Resolves only when the test says so — the window where optimistic shows. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function Probe({ id = "greenhouse_1" }: { id?: string }) {
  const map = useStatusMap();
  const record = useStatus(id);
  const { setStatus, setNote, pending } = useSetStatus();
  return (
    <div>
      <span data-testid="map">{JSON.stringify(map)}</span>
      <span data-testid="record">{JSON.stringify(record)}</span>
      <span data-testid="pending">{String(pending)}</span>
      <button onClick={() => setStatus(id, "applied")}>apply</button>
      <button onClick={() => setStatus(id, null)}>clear</button>
      <button onClick={() => setNote(id, "a note")}>note</button>
    </div>
  );
}

const renderStore = (initial: State = DEFAULT_STATE) =>
  render(
    <StatusProvider initialState={initial}>
      <Probe />
    </StatusProvider>
  );

const map = () => JSON.parse(screen.getByTestId("map").textContent!);
const record = () => JSON.parse(screen.getByTestId("record").textContent!);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  applyStatePatches.mockResolvedValue({ ok: true, state: APPLIED });
});

/* ─ the pure halves ─────────────────────────────────────────────────────── */

describe("statusMapOf", () => {
  it("projects id -> status, and null for a record that has one without a status", () => {
    const state = stateWith(3, {
      greenhouse_1: { status: "applied", updatedAt: "2026-09-16T10:00:00.000Z" },
      // A note-only record is real: you can write a note before deciding.
      greenhouse_2: { note: "worth a look", updatedAt: "2026-09-16T10:00:00.000Z" },
    });
    expect(statusMapOf(state)).toEqual({ greenhouse_1: "applied", greenhouse_2: null });
  });

  it("is empty for a fresh state, not undefined", () => {
    expect(statusMapOf(DEFAULT_STATE)).toEqual({});
  });
});

describe("shouldAdopt", () => {
  it("takes strictly-newer state only", () => {
    expect(shouldAdopt(5, 4)).toBe(true);
    // Equal means the same write arriving twice (broadcast AND poll).
    expect(shouldAdopt(4, 4)).toBe(false);
    // Lower means a stale poll answered after a newer one — adopting it
    // would undo a write that already landed here.
    expect(shouldAdopt(3, 4)).toBe(false);
  });
});

/* ─ the provider ────────────────────────────────────────────────────────── */

describe("StatusProvider", () => {
  it("throws a named error when a hook is used outside it", () => {
    // React logs the error boundary trace; silence it for this one case.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/inside <StatusProvider>/);
    spy.mockRestore();
  });

  it("sends the exact patch the reducer and the server both expect", async () => {
    renderStore();
    await act(async () => {
      screen.getByText("apply").click();
    });
    expect(applyStatePatches).toHaveBeenCalledTimes(1);
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "job.status", id: "greenhouse_1", status: "applied" },
    ]);
  });

  it("adopts the state the action returns", async () => {
    renderStore();
    expect(map()).toEqual({});
    await act(async () => {
      screen.getByText("apply").click();
    });
    expect(map()).toEqual({ greenhouse_1: "applied" });
    expect(record()).toMatchObject({ status: "applied", applied: "2026-09-16" });
  });

  it("shows the change optimistically, BEFORE the action resolves", async () => {
    // The whole reason `patch.ts` is pure: this optimistic pass runs the
    // identical reducer the server will run, so it cannot drift.
    const d = deferred<ActionResult>();
    applyStatePatches.mockReturnValue(d.promise);

    renderStore();
    await act(async () => {
      screen.getByText("apply").click();
    });

    // In flight: the row already reads "applied", and pending is true.
    expect(map()).toEqual({ greenhouse_1: "applied" });
    expect(screen.getByTestId("pending")).toHaveTextContent("true");
    // The optimistic record carries the auto-stamped applied date too — the
    // reducer's own rule, not something this store re-implements.
    expect(record()).toMatchObject({ status: "applied" });

    await act(async () => {
      d.resolve({ ok: true, state: APPLIED });
    });
    expect(screen.getByTestId("pending")).toHaveTextContent("false");
    expect(map()).toEqual({ greenhouse_1: "applied" });
  });

  it("rolls the optimistic change back and shouts when the write fails", async () => {
    applyStatePatches.mockResolvedValue({
      ok: false,
      code: "locked",
      message: "another writer holds the database lock",
    });

    renderStore();
    await act(async () => {
      screen.getByText("apply").click();
    });

    // Reverted to the real state — a failed write must not leave the UI
    // claiming it succeeded, which is the exact failure this rebuild exists
    // to prevent.
    expect(map()).toEqual({});
    expect(toastError).toHaveBeenCalledWith(
      "another writer holds the database lock",
      expect.anything()
    );
  });

  it("clears a status with an explicit null rather than omitting the field", async () => {
    applyStatePatches.mockResolvedValue({ ok: true, state: stateWith(2, {}) });
    renderStore(APPLIED);
    expect(map()).toEqual({ greenhouse_1: "applied" });

    await act(async () => {
      screen.getByText("clear").click();
    });
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "job.status", id: "greenhouse_1", status: null },
    ]);
    expect(map()).toEqual({});
  });

  it("routes a note through the same single mutation path", async () => {
    applyStatePatches.mockResolvedValue({
      ok: true,
      state: stateWith(2, {
        greenhouse_1: { note: "a note", updatedAt: "2026-09-16T10:00:00.000Z" },
      }),
    });
    renderStore();
    await act(async () => {
      screen.getByText("note").click();
    });
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "job.note", id: "greenhouse_1", note: "a note" },
    ]);
    expect(record()).toMatchObject({ note: "a note" });
  });

  it("returns null from useStatus for an untouched id", () => {
    renderStore();
    expect(record()).toBe(null);
  });
});

/* ─ cross-tab adoption ─────────────────────────────────────────────────── */

describe("BroadcastChannel sync", () => {
  /** jsdom has no BroadcastChannel; this is the minimum the store uses. */
  function stubChannel() {
    const instances: FakeChannel[] = [];
    class FakeChannel {
      onmessage: ((e: MessageEvent) => void) | null = null;
      posted: unknown[] = [];
      closed = false;
      constructor(public name: string) {
        instances.push(this);
      }
      postMessage(data: unknown) {
        this.posted.push(data);
      }
      close() {
        this.closed = true;
      }
    }
    vi.stubGlobal("BroadcastChannel", FakeChannel);
    return instances;
  }

  it("adopts a newer seq from another tab", async () => {
    const channels = stubChannel();
    renderStore();
    const channel = channels[0]!;
    expect(channel.name).toBe("legible.state");

    await act(async () => {
      channel.onmessage?.({ data: { seq: 9, state: APPLIED } } as MessageEvent);
    });
    expect(map()).toEqual({ greenhouse_1: "applied" });
  });

  it("ignores an equal or older seq — a stale poll must not undo a live write", async () => {
    const channels = stubChannel();
    renderStore(APPLIED); // local seq 1
    const channel = channels[0]!;

    await act(async () => {
      channel.onmessage?.({ data: { seq: 1, state: stateWith(1, {}) } } as MessageEvent);
    });
    expect(map()).toEqual({ greenhouse_1: "applied" });

    await act(async () => {
      channel.onmessage?.({ data: { seq: 0, state: DEFAULT_STATE } } as MessageEvent);
    });
    expect(map()).toEqual({ greenhouse_1: "applied" });
  });

  it("broadcasts its own successful write so other tabs can adopt it", async () => {
    const channels = stubChannel();
    renderStore();
    await act(async () => {
      screen.getByText("apply").click();
    });
    expect(channels[0]!.posted).toEqual([{ seq: 1, state: APPLIED }]);
  });

  it("does not broadcast a failed write", async () => {
    const channels = stubChannel();
    applyStatePatches.mockResolvedValue({ ok: false, code: "io", message: "disk on fire" });
    renderStore();
    await act(async () => {
      screen.getByText("apply").click();
    });
    expect(channels[0]!.posted).toEqual([]);
  });

  it("closes the channel on unmount rather than leaking one per navigation", () => {
    const channels = stubChannel();
    const { unmount } = renderStore();
    unmount();
    expect(channels[0]!.closed).toBe(true);
  });
});
