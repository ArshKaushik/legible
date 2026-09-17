// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE, type State } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { MonthRow } from "@/lib/skill-analysis";
import { CheckpointBlock } from "./checkpoint-block";

// `StatusProvider` imports the real server action module unless mocked —
// that module chain reaches `server-only`, which throws when pulled into a
// client/test bundle. Same fix every other status-store test in this phase
// (`move-checkbox`, `queue-compact`, `queue-view`) already needed.
vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: vi.fn(async () => ({ ok: true, state: DEFAULT_STATE })),
}));

const month: MonthRow = {
  m: "Sep 2026",
  items: ["Ship the migration essay", "Post it on LinkedIn"],
  check: "You shipped the essay and it is live.",
  key: "2026-09",
};

const render = (ui: React.ReactElement, initialState: State = DEFAULT_STATE) =>
  rtlRender(ui, {
    wrapper: ({ children }) => (
      <StatusProvider initialState={initialState}>{children}</StatusProvider>
    ),
  });

afterEach(cleanup);

describe("CheckpointBlock", () => {
  it("renders the month label, prose and item list", () => {
    render(<CheckpointBlock month={month} />);
    expect(screen.getByText("Checkpoint, end of Sep 2026")).toBeInTheDocument();
    expect(screen.getByText(month.check)).toBeInTheDocument();
    expect(screen.getByText("— Ship the migration essay")).toBeInTheDocument();
    expect(screen.getByText("— Post it on LinkedIn")).toBeInTheDocument();
  });

  it("applies no destructive styling when no check has been recorded yet", () => {
    render(<CheckpointBlock month={month} />);
    expect(screen.getByText(month.check).parentElement).not.toHaveClass("border-destructive/40");
  });

  it("applies destructive styling on a failed check", () => {
    render(<CheckpointBlock month={month} />, {
      ...DEFAULT_STATE,
      checks: { "2026-09": "fail" },
    });
    expect(screen.getByText(month.check).parentElement).toHaveClass("border-destructive/40");
  });

  it("applies NO --success styling on a passed check — the token stays reserved for `offer`", () => {
    render(<CheckpointBlock month={month} />, {
      ...DEFAULT_STATE,
      checks: { "2026-09": "pass" },
    });
    const box = screen.getByText(month.check).parentElement;
    expect(box).not.toHaveClass("border-destructive/40");
    expect(box?.className ?? "").not.toMatch(/success/);
  });
});
