// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, render as rtlRender, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { JobRow } from "@/lib/job";
import { DEFAULT_STATE } from "@/lib/db/schema";
import { StatusProvider } from "@/lib/use-status-store";
import { RoleSheet } from "./role-sheet";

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

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: () =>
      Promise.resolve({
        desc: "The full job description.",
        fitc: {},
        pric: {},
        start: null,
        startx: null,
      }),
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const JOB: JobRow = {
  id: "greenhouse_1", i: 0, co: "Acme", t: "Senior Product Designer", fam: "product",
  arch: "A", sen: "senior", tsen: "senior", yoe: null, loc: "Remote", workplace: "remote",
  lo: null, hi: null, plat: "greenhouse", ats: "greenhouse", fric: "low", ai: "no",
  aitool: "no", code: "", spons: "unstated", fit: 90, fitc: {}, pri: 1, pric: {},
  live: "live", kind: "full-time", origin: "", postedISO: null, days: 3, stale: "fresh",
  dl: null, dlk: null, start: null, startx: null, url: null, src: "", alsocorpus: false,
  legacyKey: "",
} as JobRow;

describe("RoleSheet", () => {
  it("renders nothing to the DOM when job is null", () => {
    render(<RoleSheet job={null} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
    expect(screen.queryByText("Senior Product Designer")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("the Sheet itself unmounts on close, not just the content inside it", () => {
    // Checking for TEXT ("Senior Product Designer") cannot distinguish the
    // real `open={job !== null}` binding from the component's own inner
    // `job ? content : null` ternary — both hide the same text, so a version
    // with `open` hardcoded to `true` passed a text-based version of this
    // test. Base UI fully UNMOUNTS `[data-slot="sheet-content"]` when `open`
    // is false (confirmed by probing) rather than merely hiding it, so
    // checking for the ELEMENT is what actually exercises the `open` prop.
    const { rerender } = render(<RoleSheet job={JOB} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
    expect(document.querySelector('[data-slot="sheet-content"]')).toBeInTheDocument();

    rerender(<RoleSheet job={null} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
    expect(document.querySelector('[data-slot="sheet-content"]')).not.toBeInTheDocument();
  });

  it("shows the right title and company immediately, before the fetch resolves", () => {
    render(<RoleSheet job={JOB} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
    expect(screen.getByText("Senior Product Designer")).toBeInTheDocument();
    expect(screen.getByText("Acme")).toBeInTheDocument();
  });

  it("shows a skeleton, not a spinner, while the description loads", () => {
    // `document`, not RTL's own `container`: Sheet content is a Base UI
    // Dialog popup, portaled to `document.body` rather than rendered inside
    // the container `render()` creates — the first version of this
    // assertion searched the wrong root and found nothing at all.
    fetchMock.mockImplementation(() => new Promise(() => {})); // never resolves
    render(<RoleSheet job={JOB} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
    expect(document.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();
  });

  it("renders the description once the fetch resolves", async () => {
    render(<RoleSheet job={JOB} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
    await waitFor(() => {
      expect(screen.getByText("The full job description.")).toBeInTheDocument();
    });
  });

  it("both Role and Company tabs are present", () => {
    render(<RoleSheet job={JOB} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
    expect(screen.getByRole("tab", { name: "Role" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Company" })).toBeInTheDocument();
  });

  /**
   * The deferred observation from the phase-9 sweep: the status control
   * used to live inside RoleTab's own scrollable body, so reading down a
   * long description scrolled it out of view — the one control this whole
   * panel exists to make easy to reach. Moved into the sheet's header,
   * which sits above both tabs' `overflow-y-auto` regions, so it survives
   * both scrolling and switching tabs.
   */
  describe("the status control lives in the header, not a scrollable tab body", () => {
    it("renders in the header, immediately, alongside the title", () => {
      render(<RoleSheet job={JOB} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
      const header = document.querySelector('[data-slot="sheet-header"]')!;
      expect(header).toBeInTheDocument();
      expect(header.querySelector('[role="combobox"]')).toBeInTheDocument();
    });

    it("stays mounted after switching to the Company tab — proof it is outside that tab's own content", async () => {
      render(<RoleSheet job={JOB} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
      await userEvent.click(screen.getByRole("tab", { name: "Company" }));
      const header = document.querySelector('[data-slot="sheet-header"]')!;
      expect(header.querySelector('[role="combobox"]')).toBeInTheDocument();
    });

    it("RoleTab itself no longer renders it — it would be a second, stale copy if it did", () => {
      render(<RoleSheet job={JOB} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
      // Exactly one combobox on the page: the header's. If RoleTab still had
      // its own, this would find two.
      expect(screen.getAllByRole("combobox")).toHaveLength(1);
    });
  });

  it("fetches the description for the right id, and caches across a rerender", async () => {
    const { rerender } = render(<RoleSheet job={JOB} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/jobs/greenhouse_1",
      expect.anything()
    );

    act(() => rerender(<RoleSheet job={null} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />)); // close
    act(() => rerender(<RoleSheet job={JOB} jobs={[JOB]} companies={[]} onOpenChange={() => {}} />)); // reopen
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchMock).toHaveBeenCalledTimes(1); // still one — cached
  });
});
