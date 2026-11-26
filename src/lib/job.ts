/** Shapes emitted by scripts/import_harvest.py. */

export type Fit = Record<string, number>;

export type JobRow = {
  id: string;
  i: number;
  co: string;
  t: string;
  fam: string;
  arch: string;
  sen: string;
  tsen: string;
  yoe: number | null;
  loc: string | null;
  workplace: "remote" | "hybrid" | "onsite" | null;
  lo: number | null;
  hi: number | null;
  plat: string;
  ats: string;
  fric: "low" | "medium" | "high";
  ai: "yes" | "no";
  aitool: "yes" | "no";
  code: string;
  spons: string;
  fit: number;
  fitc: Fit;
  pri: number;
  pric: Record<string, string | number>;
  live: "live" | "closed" | "unverified";
  /**
   * Set only on a job you tracked that a later harvest no longer listed:
   * the importer keeps it as `closed` instead of dropping it, and this is
   * the date of the last harvest that still had it (`import_harvest.py`'s
   * `carry_forward`).
   */
  lastSeen?: string;
  kind: string;
  origin: string;
  postedISO: string | null;
  days: number | null;
  stale: string | null;
  dl: string | null;
  dlk: string | null;
  start: string | null;
  startx: string | null;
  url: string | null;
  src: string;
  alsocorpus: boolean;
  legacyKey: string;
};

export type Facets = Record<string, string[]>;

export type Meta = {
  buildId: string;
  generated: string;
  pipelineGenerated: string | null;
  importedAt: string;
  n_jobs: number;
  n_live: number;
  n_closed: number;
  n_companies: number;
  n_p1: number;
  n_withcomp: number;
  n_deep: number;
  n_funded: number;
  companies_probed: number;
  boards_resolved: number;
  jobs_scanned: number;
  by_platform: Record<string, number>;
  unreachable: { co: string; why: string }[];
};

export type Founder = {
  name: string;
  title?: string | null;
  linkedin?: string | null;
  x?: string | null;
};

export type Company = {
  name: string;
  tier: "light" | "deep";
  n_roles: number;
  teamLabel: string | null;
  what?: string | null;
  site?: string;
  investor?: string;
  batch?: string;
  industry?: string;
  hq?: string;
  founded?: string;
  founders?: Founder[];
  careers_url?: string;
  contact?: { careers?: string; email?: string | null; email_inferred?: boolean | null };
  funding?: Record<string, string | null>;
  src?: string;
};

export type Funded = {
  name: string;
  website?: string;
  round: string;
  amount: string | null;
  raised_date: string;
  lead: string | null;
  what: string;
  hq: string;
  team_size: string | null;
  has_design_role: boolean;
  how_checked: string;
  careers_url?: string;
  source_url: string;
};

export type NewGrad = {
  company: string;
  finding: string;
  role_type?: string;
  may2027_eligible: boolean | null;
  confidence: string;
  evidence: string;
  benchmark_req: string | null;
  eligibility_text: string | null;
  why_it_matters: string;
  source_url: string;
};
