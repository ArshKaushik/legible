// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "@/lib/db/schema";
import type { State } from "@/lib/db/schema";
import type { ActionResult } from "@/app/_actions/state";
import { HIDDEN_BY_ACTIONED, KEPT_BY_ACTIONED, STATUSES, statusLabel } from "@/lib/statuses";

const applyStatePatches = vi.fn<(input: unknown) => Promise<ActionResult>>();
vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: (input: unknown) => applyStatePatches(input),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const { StatusProvider } = await import("@/lib/use-status-store");
const { StatusSelect } = await import("./status-select");

const ID = "greenhouse_1";

const stateWith = (seq: number, jobs: State["jobs"]): State => ({
  ...DEFAULT_STATE,
  seq,
  updatedAt: "2026-09-16T10:00:00.000Z",
  jobs,
});

const renderSelect = (initial: State = DEFAULT_STATE) =>
  render(
    <StatusProvider initialState={initial}>
      <StatusSelect id={ID} />
    </StatusProvider>
  );

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

beforeEach(() => {
  applyStatePatches.mockResolvedValue({
    ok: true,
    state: stateWith(1, {
      [ID]: { status: "applied", applied: "2026-09-16", updatedAt: "2026-09-16T10:00:00.000Z" },
    }),
  });
});

/** Base UI renders the listbox into a portal, so query `document`. */
const openMenu = async () => {
  await act(async () => {
    screen.getByRole("combobox").click();
  });
};

describe("StatusSelect", () => {
  it("shows the real badge on the trigger, untouched when there is no record", () => {
    renderSelect();
    expect(screen.getByRole("combobox")).toHaveTextContent("Untouched");
  });

  it("shows the current status on the trigger when there is one", () => {
    renderSelect(
      stateWith(1, { [ID]: { status: "screening", updatedAt: "2026-09-16T10:00:00.000Z" } })
    );
    expect(screen.getByRole("combobox")).toHaveTextContent("Screening");
  });

  it("offers untouched plus all nine statuses — every one from STATUSES, none invented", async () => {
    renderSelect();
    await openMenu();
    const options = [...document.querySelectorAll('[role="option"]')].map((o) =>
      o.textContent?.trim()
    );
    expect(options).toHaveLength(STATUSES.length + 1);
    expect(options).toContain("Untouched");
    for (const s of STATUSES) expect(options).toContain(statusLabel(s.v));
  });

  it("groups on the SAME predicate `hide actioned` uses, so the headings name real semantics", async () => {
    renderSelect();
    await openMenu();
    const groups = [...document.querySelectorAll('[role="group"]')];
    expect(groups).toHaveLength(2);

    const labelled = groups.map((g) => ({
      label: g.textContent?.includes("Needs you") ? "Needs you" : "Actioned",
      // Options are sentence case; the shared lists are the lower-case forms
      // the "Hide actioned" tooltip reads mid-sentence.
      options: [...g.querySelectorAll('[role="option"]')].map((o) =>
        o.textContent?.trim().toLowerCase()
      ),
    }));
    const needsYou = labelled.find((g) => g.label === "Needs you")!;
    const actioned = labelled.find((g) => g.label === "Actioned")!;

    // KEPT_BY_ACTIONED / HIDDEN_BY_ACTIONED are what the checkbox's own
    // tooltip promises — the groups must partition exactly the same way.
    expect(needsYou.options.sort()).toEqual([...KEPT_BY_ACTIONED].sort());
    expect(actioned.options.sort()).toEqual([...HIDDEN_BY_ACTIONED].sort());
  });

  it("does not nest a StatusBadge inside the items — only the trigger gets one", async () => {
    renderSelect();
    await openMenu();
    // A solid `default` chip inside a `focus:bg-accent` row double-encodes,
    // and bg-primary fights bg-accent. Items are a bare glyph plus a label.
    for (const option of document.querySelectorAll('[role="option"]')) {
      expect(option.querySelector('[data-slot="badge"]')).toBeNull();
    }
    expect(screen.getByRole("combobox").querySelector('[data-slot="badge"]')).not.toBeNull();
  });

  it("writes the chosen status through the one mutation path", async () => {
    renderSelect();
    await openMenu();
    // Base UI puts no `data-value` on its options, so this goes by the
    // accessible name — which is what a user actually picks by anyway.
    await act(async () => {
      screen.getByRole("option", { name: "Applied" }).click();
    });
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "job.status", id: ID, status: "applied" },
    ]);
  });

  it("clears with an explicit null rather than an empty string", async () => {
    applyStatePatches.mockResolvedValue({ ok: true, state: stateWith(2, {}) });
    renderSelect(
      stateWith(1, { [ID]: { status: "applied", updatedAt: "2026-09-16T10:00:00.000Z" } })
    );
    await openMenu();
    await act(async () => {
      screen.getByRole("option", { name: "Untouched" }).click();
    });
    // `""` is only a UI sentinel — the reducer needs a real null to delete
    // the field rather than store an empty status.
    expect(applyStatePatches).toHaveBeenCalledWith([
      { kind: "job.status", id: ID, status: null },
    ]);
  });

  it("never stamps the applied date itself — that is the reducer's job", async () => {
    renderSelect();
    await openMenu();
    await act(async () => {
      screen.getByRole("option", { name: "Applied" }).click();
    });
    // A `job.applied` patch from here would be a second implementation of a
    // rule `patch.ts` already owns, and the two would drift.
    const kinds = applyStatePatches.mock.calls.flatMap(([input]) =>
      (input as { kind: string }[]).map((p) => p.kind)
    );
    expect(kinds).toEqual(["job.status"]);
  });
});

describe("StatusSelect in a table cell (2026-11-26)", () => {
  const renderCell = (initial: State = DEFAULT_STATE) =>
    render(
      <StatusProvider initialState={initial}>
        <StatusSelect id={ID} variant="cell" />
      </StatusProvider>
    );

  it("reads 'Untouched' as quiet text, not a badge, and stays out of the tab order", () => {
    renderCell();
    const trigger = screen.getByRole("combobox", { name: "Change status" });
    expect(trigger).toHaveTextContent("Untouched");
    expect(trigger.querySelector("[data-slot=badge]")).toBeNull();
    expect(trigger).toHaveAttribute("tabindex", "-1");
  });

  it("shows the set status as its badge, and changes it in place", async () => {
    renderCell(
      stateWith(1, { [ID]: { status: "interested", updatedAt: "2026-09-16T10:00:00.000Z" } })
    );
    const trigger = screen.getByRole("combobox", { name: "Change status" });
    expect(trigger).toHaveTextContent("Interested");
    await act(async () => trigger.click());
    await act(async () => {
      screen.getByRole("option", { name: "Applied" }).click();
    });
    expect(applyStatePatches).toHaveBeenCalledOnce();
  });
});
