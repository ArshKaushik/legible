// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render as rtlRender, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_STATE } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import type { JobWithStatus } from "@/lib/columns";
import type { JobDetailState } from "@/lib/use-job-detail";
import { RoleTab } from "./role-tab";

// `StatusSelect`/`NotesField` reach the server action, which imports the
// `server-only` barrel — real in the app (the RSC boundary handles it), but
// vitest resolves the actual module and the marker throws. Mocked here
// rather than globally so each file's expectations stay visible, and because
// a component test must never touch the real database.
vi.mock("@/app/_actions/state", () => ({
  applyStatePatches: vi.fn().mockResolvedValue({ ok: true, state: DEFAULT_STATE }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

/** Every render needs the provider those two controls read from. */
const render = (ui: React.ReactElement) =>
  rtlRender(ui, {
    wrapper: ({ children }) => (
      <StatusProvider initialState={DEFAULT_STATE}>{children}</StatusProvider>
    ),
  });

afterEach(() => cleanup());

const READY_EMPTY: JobDetailState = {
  status: "ready",
  detail: { desc: "A full description.", fitc: {}, pric: {}, start: null, startx: null },
};

/** All-null optionals — the phase-8b "done means" fixture. Only the
 *  non-nullable `JobRow` fields get real values; everything the `row(k,v)`
 *  helper is meant to skip is deliberately null/empty here. */
const NULL_JOB: JobWithStatus = {
  id: "x_1", i: 0, co: "Acme", t: "Designer", fam: "", arch: "A", sen: "",
  tsen: "", yoe: null, loc: null, workplace: null, lo: null, hi: null,
  plat: "greenhouse", ats: "greenhouse", fric: "low", ai: "no", aitool: "no",
  code: "", spons: "", fit: 33, fitc: { role_family: 20 }, pri: 3, pric: {},
  live: "live", kind: "", origin: "", postedISO: null, days: null, stale: null,
  dl: null, dlk: null, start: null, startx: null, url: null, src: "",
  alsocorpus: false, legacyKey: "",
} as JobWithStatus;

const FULL_JOB: JobWithStatus = {
  id: "greenhouse_1", i: 0, co: "Acme", t: "Senior Product Designer", fam: "design-engineer",
  arch: "D", sen: "senior", tsen: "senior", yoe: 5, loc: "Remote", workplace: "remote",
  lo: 180000, hi: 220000, plat: "greenhouse", ats: "greenhouse", fric: "high", ai: "yes",
  aitool: "yes", code: "ships-production", spons: "explicit-yes", fit: 90,
  fitc: { role_family: 30, archetype: 12, seniority: 17, comp: 12, ai_facing: 12, code: 6,
    sponsorship: 8, stage: 3 },
  pri: 1, pric: {}, live: "live", kind: "full-time", origin: "live-harvest",
  postedISO: "2026-07-15", days: 62, stale: "stale", dl: null, dlk: "estimated",
  start: "2027-06", startx: "during summer 2027", url: "https://example.com/job",
  src: "", alsocorpus: true, legacyKey: "",
} as JobWithStatus;

describe("RoleTab", () => {
  it("renders every row for a fixture with all-null optionals, without throwing", () => {
    render(<RoleTab job={NULL_JOB} detail={READY_EMPTY} />);
    // Priority and Fit are never null on a JobRow, so they always render.
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("33")).toBeInTheDocument();
    // No Status row in the `<dl>` (9b) — the interactive select that makes
    // this non-repetition correct now lives in the sheet's own header
    // (role-sheet.test.tsx), not in RoleTab itself; see that file's tests.
    expect(screen.queryByText("Status")).not.toBeInTheDocument();
  });

  it("skips a row whose value is null, undefined, or empty", () => {
    render(<RoleTab job={NULL_JOB} detail={READY_EMPTY} />);
    expect(screen.queryByText("Compensation")).not.toBeInTheDocument();
    expect(screen.queryByText("Location")).not.toBeInTheDocument();
    expect(screen.queryByText("Workplace")).not.toBeInTheDocument();
    expect(screen.queryByText("Stated start")).not.toBeInTheDocument();
    expect(screen.queryByText("Posted")).not.toBeInTheDocument();
    expect(screen.queryByText("Deadline")).not.toBeInTheDocument();
    expect(screen.queryByText("Years")).not.toBeInTheDocument();
  });

  it("shows every optional row once its field is populated", () => {
    render(<RoleTab job={FULL_JOB} detail={READY_EMPTY} />);
    expect(screen.getByText("Compensation")).toBeInTheDocument();
    expect(screen.getByText("$180K–$220K")).toBeInTheDocument();
    expect(screen.getByText("Location")).toBeInTheDocument();
    // Location and Workplace both read "Remote" for this fixture.
    expect(screen.getAllByText("Remote")).toHaveLength(2);
    expect(screen.getByText("Workplace")).toBeInTheDocument();
    expect(screen.getByText("Years")).toBeInTheDocument();
    expect(screen.getByText("5+ yrs")).toBeInTheDocument();
  });

  it("prefers the verbatim stated-start text over the normalised month", () => {
    render(<RoleTab job={FULL_JOB} detail={READY_EMPTY} />);
    expect(screen.getByText("during summer 2027")).toBeInTheDocument();
    expect(screen.queryByText("2027-06")).not.toBeInTheDocument();
  });

  it("formats postedISO as a real date, never the raw string or an epoch number", () => {
    render(<RoleTab job={FULL_JOB} detail={READY_EMPTY} />);
    expect(screen.getByText("July 15, 2026 · 62d, stale")).toBeInTheDocument();
    expect(screen.queryByText("2026-07-15")).not.toBeInTheDocument();
  });

  it("uses real archetype and role-family labels, not the bare letter or slug", () => {
    render(<RoleTab job={FULL_JOB} detail={READY_EMPTY} />);
    expect(screen.getByText("Design engineer")).toBeInTheDocument();
    expect(screen.getByText("Design engineering")).toBeInTheDocument();
    expect(screen.queryByText(/^D$/)).not.toBeInTheDocument();
  });

  it("shows the corpus provenance row only when alsocorpus is set", () => {
    render(<RoleTab job={FULL_JOB} detail={READY_EMPTY} />);
    expect(screen.getByText("In your corpus")).toBeInTheDocument();
    expect(screen.getByText("one of the 49 JDs you screenshotted")).toBeInTheDocument();

    cleanup();
    render(<RoleTab job={NULL_JOB} detail={READY_EMPTY} />);
    expect(screen.queryByText("In your corpus")).not.toBeInTheDocument();
  });

  describe("fit breakdown", () => {
    it("sums the components when they equal the displayed fit", () => {
      const job = { ...NULL_JOB, fit: 50, fitc: { role_family: 50 } };
      render(<RoleTab job={job} detail={READY_EMPTY} />);
      expect(screen.getByText("Sums to 50.")).toBeInTheDocument();
    });

    it("discloses the scaling when the raw sum is scaled to 100", () => {
      // score.py scales the sum from 107 to 100 (2026-12-01), so the
      // components underneath never add up to the number above on their own.
      const job = { ...NULL_JOB, fit: 95, fitc: { role_family: 30, comp: 12, archetype: 60 } };
      render(<RoleTab job={job} detail={READY_EMPTY} />);
      expect(screen.getByText("102 of 107 points, scaled to 95 out of 100.")).toBeInTheDocument();
    });

    it("says when a role is held below its scaled score", () => {
      // Engineering roles are held at 25 whatever their points.
      const job = { ...NULL_JOB, fit: 25, fitc: { role_family: 0, comp: 12, archetype: 40 } };
      render(<RoleTab job={job} detail={READY_EMPTY} />);
      expect(screen.getByText("52 of 107 points, held at 25 for this kind of role.")).toBeInTheDocument();
    });

    it("lists location in the breakdown", () => {
      const job = { ...NULL_JOB, fit: 5, fitc: { location: 5 } };
      render(<RoleTab job={job} detail={READY_EMPTY} />);
      expect(screen.getByText("Location fit")).toBeInTheDocument();
    });

    it("always shows the sorting-aid disclaimer", () => {
      render(<RoleTab job={NULL_JOB} detail={READY_EMPTY} />);
      expect(screen.getByText("Fit is a sorting aid, not a verdict.")).toBeInTheDocument();
    });
  });

  describe("description", () => {
    it("shows a skeleton while loading, not the notes textarea's placeholder", () => {
      render(<RoleTab job={NULL_JOB} detail={{ status: "loading" }} />);
      expect(document.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();
      expect(screen.queryByText("A full description.")).not.toBeInTheDocument();
    });

    it("shows the error message on an error state", () => {
      render(<RoleTab job={NULL_JOB} detail={{ status: "error", message: "network down" }} />);
      expect(screen.getByText(/Could not load the description: network down/)).toBeInTheDocument();
    });

    it("renders the fetched description once ready", () => {
      render(<RoleTab job={NULL_JOB} detail={READY_EMPTY} />);
      expect(screen.getByText("A full description.")).toBeInTheDocument();
    });
  });

  it("renders a LIVE notes field — 9b wired it, so it must not be disabled", () => {
    render(<RoleTab job={NULL_JOB} detail={READY_EMPTY} />);
    const textarea = screen.getByRole("textbox");
    expect(textarea).toBeEnabled();
    expect(textarea).toHaveAccessibleName("Notes");
  });

  it("links to the posting when a url exists, and says so plainly when it doesn't", () => {
    render(<RoleTab job={FULL_JOB} detail={READY_EMPTY} />);
    expect(screen.getByRole("link", { name: /Open posting/ })).toHaveAttribute(
      "href",
      "https://example.com/job"
    );

    cleanup();
    render(<RoleTab job={NULL_JOB} detail={READY_EMPTY} />);
    expect(screen.getByText("No posting link on file")).toBeInTheDocument();
  });
});
