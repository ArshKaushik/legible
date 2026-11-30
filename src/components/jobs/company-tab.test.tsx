// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { JobWithStatus } from "@/lib/columns";
import type { Company } from "@/lib/job";
import { CompanyTab } from "./company-tab";

afterEach(() => cleanup());

const job = (overrides: Partial<JobWithStatus> & { id: string; co: string }): JobWithStatus =>
  ({
    i: 0, t: "Designer", fam: "product", arch: "A", sen: "senior", tsen: "senior",
    yoe: null, loc: null, workplace: null, lo: null, hi: null, plat: "greenhouse",
    ats: "greenhouse", fric: "low", ai: "no", aitool: "no", code: "", spons: "unstated",
    fit: 50, fitc: {}, pri: 3, pric: {}, live: "live", kind: "full-time", origin: "",
    postedISO: null, days: null, stale: null, dl: null, dlk: null, start: null,
    startx: null, url: null, src: "", alsocorpus: false, legacyKey: "", ...overrides,
  }) as JobWithStatus;

const DEEP: Company = {
  name: "Plaid",
  tier: "deep",
  n_roles: 4,
  teamLabel: "~800",
  what: "The API layer that connects fintech apps to bank accounts.",
  hq: "San Francisco, CA",
  founded: "2013",
  batch: undefined,
  industry: "Fintech infrastructure",
  investor: "a16z",
  site: "https://plaid.com",
  founders: [
    { name: "Zach Perret", title: "Co-founder & CEO", linkedin: null, x: null },
    { name: "William Hockey", title: "Co-founder", linkedin: "https://linkedin.com/in/whockey", x: "https://x.com/whockey" },
  ],
  contact: { careers: "https://jobs.ashbyhq.com/plaid", email: null, email_inferred: null },
  funding: { round: "tender offer", amount: null, lead: null, total: null, stage: "late-stage" },
};

const LIGHT: Company = { name: "Figma", tier: "light", n_roles: 13, teamLabel: null, what: null, investor: "Sequoia Capital" };

describe("CompanyTab", () => {
  it("shows a deep-tier company's research: hq, founded, funding, founders", () => {
    render(<CompanyTab job={job({ id: "x_1", co: "Plaid" })} companies={[DEEP]} jobs={[]} />);
    expect(screen.getByText("San Francisco, CA")).toBeInTheDocument();
    expect(screen.getByText("2013")).toBeInTheDocument();
    // Through roundLabel: the stored code never reaches the screen (#239).
    expect(screen.getByText("Late stage")).toBeInTheDocument();
    expect(screen.getByText("Zach Perret")).toBeInTheDocument();
    expect(screen.getByText("William Hockey")).toBeInTheDocument();
    expect(screen.queryByText("Not researched yet")).not.toBeInTheDocument();
  });

  it('shows "not researched yet" for a light-tier company instead of blanks', () => {
    render(<CompanyTab job={job({ id: "x_1", co: "Figma" })} companies={[LIGHT]} jobs={[]} />);
    expect(screen.getByText(/Not researched yet/)).toBeInTheDocument();
    expect(screen.queryByText("HQ")).not.toBeInTheDocument();
    expect(screen.queryByText("Founded")).not.toBeInTheDocument();
  });

  it('falls back to a bare {name, tier: "light"} record when the company is missing entirely', () => {
    render(<CompanyTab job={job({ id: "x_1", co: "Some New Startup" })} companies={[]} jobs={[]} />);
    expect(screen.getByText("Some New Startup")).toBeInTheDocument();
    expect(screen.getByText(/Not researched yet/)).toBeInTheDocument();
  });

  it("never fabricates a founder link — a null linkedin/x renders no anchor", () => {
    render(<CompanyTab job={job({ id: "x_1", co: "Plaid" })} companies={[DEEP]} jobs={[]} />);
    // Zach Perret has both links null: no LinkedIn/X anchors in his card.
    const zach = screen.getByText("Zach Perret").closest('[data-slot="card"]')!;
    expect(zach.querySelector("a")).not.toBeInTheDocument();
    // William Hockey has both: both anchors present, pointing at the real URLs.
    const william = screen.getByText("William Hockey").closest('[data-slot="card"]')!;
    expect(william.querySelector('a[href="https://linkedin.com/in/whockey"]')).toBeInTheDocument();
    expect(william.querySelector('a[href="https://x.com/whockey"]')).toBeInTheDocument();
  });

  describe("contact box", () => {
    it("shows the inferred badge only when email_inferred is true", () => {
      const inferred: Company = { ...DEEP, contact: { email: "first@plaid.com", email_inferred: true } };
      render(<CompanyTab job={job({ id: "x_1", co: "Plaid" })} companies={[inferred]} jobs={[]} />);
      expect(screen.getByText("inferred pattern, not verified")).toBeInTheDocument();
    });

    it("shows no badge when the email is confirmed, not inferred", () => {
      const confirmed: Company = { ...DEEP, contact: { email: "hello@plaid.com", email_inferred: false } };
      render(<CompanyTab job={job({ id: "x_1", co: "Plaid" })} companies={[confirmed]} jobs={[]} />);
      expect(screen.getByText("hello@plaid.com")).toBeInTheDocument();
      expect(screen.queryByText("inferred pattern, not verified")).not.toBeInTheDocument();
    });

    it("renders nothing when there is neither an email nor a careers link", () => {
      const noContact: Company = { ...DEEP, contact: { email: null, email_inferred: null } };
      render(<CompanyTab job={job({ id: "x_1", co: "Plaid" })} companies={[noContact]} jobs={[]} />);
      expect(screen.queryByText("Contact")).not.toBeInTheDocument();
    });
  });

  describe("open design roles", () => {
    it("counts and lists only LIVE roles at the same company, not company.n_roles", () => {
      const jobs = [
        job({ id: "a", co: "Plaid", t: "Product Designer", live: "live" }),
        job({ id: "b", co: "Plaid", t: "Staff Designer", live: "live" }),
        job({ id: "c", co: "Plaid", t: "Closed Role", live: "closed" }),
        job({ id: "d", co: "Other Co", t: "Unrelated", live: "live" }),
      ];
      render(<CompanyTab job={jobs[0]!} companies={[DEEP]} jobs={jobs} />);
      expect(screen.getByText("Open design roles (2)")).toBeInTheDocument();
      expect(screen.getByText("Product Designer")).toBeInTheDocument();
      expect(screen.getByText("Staff Designer")).toBeInTheDocument();
      expect(screen.queryByText("Closed Role")).not.toBeInTheDocument();
      expect(screen.queryByText("Unrelated")).not.toBeInTheDocument();
    });

    it("says so plainly when nothing at this company is currently live", () => {
      const onlyJob = job({ id: "a", co: "Plaid", live: "closed" });
      render(<CompanyTab job={onlyJob} companies={[DEEP]} jobs={[onlyJob]} />);
      expect(screen.getByText("None currently live.")).toBeInTheDocument();
      expect(screen.getByText("Open design roles")).toBeInTheDocument();
    });
  });

  it("falls back to funding.stage when batch is absent", () => {
    render(<CompanyTab job={job({ id: "x_1", co: "Plaid" })} companies={[DEEP]} jobs={[]} />);
    expect(screen.getByText("Batch/stage")).toBeInTheDocument();
    // Through roundLabel: the stored code never reaches the screen (#239).
    expect(screen.getByText("Late stage")).toBeInTheDocument();
  });
});
