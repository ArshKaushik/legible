// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RefreshStatus } from "@/lib/refresh";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const startRefreshAction = vi.fn();
vi.mock("@/app/_actions/refresh", () => ({
  startRefreshAction: () => startRefreshAction(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const { RefreshPanel } = await import("./refresh-panel");

let served: RefreshStatus = { state: "idle" };
beforeEach(() => {
  served = { state: "idle" };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ json: async () => served }))
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const props = { lastRefreshed: "2026-11-25", today: "2026-11-25", available: true };

describe("RefreshPanel", () => {
  it("says how old the harvest is", () => {
    render(<RefreshPanel {...props} />);
    expect(screen.getByText("Jobs refreshed today")).toBeInTheDocument();
  });

  it("calls a harvest older than two weeks stale", () => {
    render(<RefreshPanel {...props} lastRefreshed="2026-09-15" />);
    expect(screen.getByText(/Jobs refreshed 71 days ago/)).toHaveTextContent("· stale");
  });

  it("hides the button where the pipeline is not available", () => {
    render(<RefreshPanel {...props} available={false} />);
    expect(screen.queryByRole("button", { name: /refresh jobs/i })).not.toBeInTheDocument();
  });

  it("picks up a run already in progress, e.g. one started from a terminal", async () => {
    served = {
      state: "running",
      step: 3,
      steps: 7,
      stepLabel: "Scraping job boards",
      done: 600,
      of: 1142,
      detail: "",
      startedAt: "2026-11-25T00:00:00Z",
    };
    render(<RefreshPanel {...props} />);
    expect(await screen.findByText("Scraping job boards · 600 / 1,142")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /refreshing/i })).toBeDisabled();
  });

  it("starts a run from the button", async () => {
    startRefreshAction.mockResolvedValue({ ok: true });
    render(<RefreshPanel {...props} />);
    await act(() => userEvent.click(screen.getByRole("button", { name: /refresh jobs/i })));
    expect(startRefreshAction).toHaveBeenCalledOnce();
  });

  it("shows why a run failed, and that the data was restored", async () => {
    served = { state: "failed", finishedAt: null, error: "score.py failed", restored: true };
    render(<RefreshPanel {...props} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Refresh failed: score.py failed The previous data was restored."
    );
  });
});
