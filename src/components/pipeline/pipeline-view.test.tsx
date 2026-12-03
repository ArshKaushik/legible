// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "@/lib/db/schema";
import type { State } from "@/lib/db/schema";
import { STATUSES } from "@/lib/statuses";
import { StatusProvider } from "@/lib/use-status-store";
import type { JobRow } from "@/lib/job";
import { newGradRow } from "@/lib/newgrad";
import { PipelineView } from "./pipeline-view";

// See role-tab.test.tsx: the store reaches the server action, which imports
// the `server-only` barrel. Mocked so this never touches the real database.
vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: vi.fn().mockResolvedValue({ ok: true, state: DEFAULT_STATE }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

afterEach(() => cleanup());

const job = (id: string, over: Partial<JobRow> = {}): JobRow =>
  ({
    id, i: 0, co: `Co-${id}`, t: `Role ${id}`, fam: "product", arch: "A", sen: "mid",
    tsen: "mid", yoe: null, loc: null, workplace: null, lo: null, hi: null,
    plat: "greenhouse", ats: "greenhouse", fric: "low", ai: "no", aitool: "no",
    code: "", spons: "unstated", fit: 50, fitc: {}, pri: 3, pric: {}, live: "live",
    kind: "full-time", origin: "", postedISO: null, days: null, stale: null, dl: null,
    dlk: null, start: null, startx: null, url: null, src: "", alsocorpus: false,
    legacyKey: "", ...over,
  }) as JobRow;

const JOBS = [
  job("greenhouse_1"),
  job("greenhouse_2"),
  job("greenhouse_3"),
  job("greenhouse_4"),
];

const stateWith = (jobs: State["jobs"]): State => ({
  ...DEFAULT_STATE,
  seq: 1,
  updatedAt: "2026-09-16T10:00:00.000Z",
  jobs,
});

const render = (jobs: JobRow[], initial: State) =>
  rtlRender(
    <StatusProvider initialState={initial}>
      <PipelineView jobs={jobs} />
    </StatusProvider>
  );

const rec = (over: Partial<State["jobs"][string]>) =>
  ({ updatedAt: "2026-09-16T10:00:00.000Z", ...over }) as State["jobs"][string];

describe("PipelineView", () => {
  it("shows an empty state pointing at the board when nothing is tracked", () => {
    render(JOBS, DEFAULT_STATE);
    expect(screen.getByText("Nothing tracked yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the board" })).toHaveAttribute("href", "/jobs");
    // And the 8b/0d placeholder is genuinely gone.
    expect(screen.queryByText(/Blocked on:/)).not.toBeInTheDocument();
  });

  it("shows a New Grad 2027 card with a status, without a priority", () => {
    const card = newGradRow(
      {
        company: "TikTok", finding: "", role_type: "newgrad", may2027_eligible: true,
        confidence: "high", evidence: "", benchmark_req: "Product Designer, Graduate (123)",
        eligibility_text: null, why_it_matters: "", source_url: "",
      },
      9
    );
    render([...JOBS, card], stateWith({ newgrad_tiktok: rec({ status: "rejected" }) }));
    const row = screen.getByText("Product Designer, Graduate").closest("tr")!;
    expect(row).toHaveTextContent("TikTok");
    expect(row.querySelector("td")).toHaveTextContent("—");
  });

  it("does not show untouched roles at all", () => {
    render(JOBS, stateWith({ greenhouse_1: rec({ status: "applied" }) }));
    expect(screen.getByText("Role greenhouse_1")).toBeInTheDocument();
    for (const id of ["greenhouse_2", "greenhouse_3", "greenhouse_4"]) {
      expect(screen.queryByText(`Role ${id}`)).not.toBeInTheDocument();
    }
  });

  it("a role marked applied appears under Applied, with a count in the header", () => {
    render(
      JOBS,
      stateWith({
        greenhouse_1: rec({ status: "applied" }),
        greenhouse_2: rec({ status: "applied" }),
      })
    );
    const group = screen.getByRole("region", { name: "Applied" });
    expect(group).toBeInTheDocument();
    expect(group).toHaveTextContent("2 roles");
    expect(group).toHaveTextContent("Role greenhouse_1");
    expect(group).toHaveTextContent("Role greenhouse_2");
  });

  it("says 'role' not 'roles' for a group of one", () => {
    render(JOBS, stateWith({ greenhouse_1: rec({ status: "offer" }) }));
    expect(screen.getByRole("region", { name: "Offer" })).toHaveTextContent("1 role");
  });

  it("renders groups in PIPELINE order, not alphabetical", () => {
    render(
      JOBS,
      stateWith({
        greenhouse_1: rec({ status: "rejected" }),
        greenhouse_2: rec({ status: "interested" }),
        greenhouse_3: rec({ status: "applied" }),
        greenhouse_4: rec({ status: "save-later" }),
      })
    );
    const order = screen.getAllByRole("region").map((r) => r.getAttribute("aria-labelledby"));
    // statuses.ts order: save-later, interested, reach-out, applied, …, rejected
    expect(order).toEqual([
      "group-save-later",
      "group-interested",
      "group-applied",
      "group-rejected",
    ]);
    // Alphabetical would have put applied first and save-later last.
    expect(order[0]).not.toBe("group-applied");
  });

  it("omits groups with nothing in them rather than showing a zero", () => {
    render(JOBS, stateWith({ greenhouse_1: rec({ status: "applied" }) }));
    expect(screen.getAllByRole("region")).toHaveLength(1);
    expect(screen.queryByText("0 roles")).not.toBeInTheDocument();
  });

  it("drops the status column from the rows — the group header carries it", () => {
    render(JOBS, stateWith({ greenhouse_1: rec({ status: "applied" }) }));
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent?.trim());
    expect(headers).not.toContain("Status");
    // Exactly one "Applied" status badge on the page: the group header's.
    // (The "Applied" date column header is a different thing, so it is
    // excluded rather than counted.)
    const badges = screen
      .getAllByText("Applied")
      .filter((el) => !el.closest("th"));
    expect(badges).toHaveLength(1);
  });

  it("shows the applied date and the note, which is what this view is for", () => {
    render(
      JOBS,
      stateWith({
        greenhouse_1: rec({
          status: "applied",
          applied: "2026-09-12",
          note: "Spoke to their design lead",
        }),
      })
    );
    expect(screen.getByText("2026-09-12")).toBeInTheDocument();
    expect(screen.getByText("Spoke to their design lead")).toBeInTheDocument();
  });

  it("shows an em dash rather than a blank when a status has no applied date", () => {
    // `loc` AND `days` are set so neither the Location nor the Posted cell
    // renders its own em dash — the first two versions of this assertion
    // matched those and failed, which is the useful kind of test failure.
    render(
      [job("greenhouse_1", { loc: "Remote", days: 12, stale: "aging" })],
      stateWith({ greenhouse_1: rec({ status: "interested" }) })
    );
    const cells = screen.getAllByRole("cell").map((c) => c.textContent?.trim());
    // Exactly one em dash: the Applied cell. An absent NOTE stays blank on
    // purpose — that column is empty on most rows, and a dash per row would
    // be noise rather than information.
    expect(cells.filter((c) => c === "—")).toHaveLength(1);
  });

  it("can render every status in STATUSES without throwing", () => {
    const jobs = STATUSES.map((s, i) => job(`greenhouse_${i + 10}`));
    const state = stateWith(
      Object.fromEntries(STATUSES.map((s, i) => [`greenhouse_${i + 10}`, rec({ status: s.v })]))
    );
    render(jobs, state);
    expect(screen.getAllByRole("region")).toHaveLength(STATUSES.length);
  });
});
