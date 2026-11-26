/**
 * Nav structure. Grouped by how a view gets used, not by what it contains —
 * dashboard.html proved that grouping matters once there are more than about
 * six destinations.
 */
export type NavItem = {
  href: string;
  label: string;
  /** key into the counts record; omit for views with no meaningful count */
  count?: string;
};

export type NavGroup = {
  label: string | null;
  items: NavItem[];
};

export const NAV: NavGroup[] = [
  // Home sits above every group, unlabelled: it is the overview of all of them.
  { label: null, items: [{ href: "/", label: "Home" }] },
  {
    label: "Work",
    items: [
      { href: "/jobs", label: "Open roles", count: "jobs" },
      { href: "/pipeline", label: "Pipeline", count: "pipeline" },
      { href: "/social", label: "Social" },
      // "Skill Analysis", never "Dashboard" — the source prototype is
      // `analysis/dashboard.html`, but "dashboard" is the generic word for
      // the wrong thing here: the app that hosts all of these is arguably
      // the dashboard. See `initialBuildPlan/phase-15/phase-15.md`.
      { href: "/skill-analysis", label: "Skill Analysis" },
    ],
  },
  {
    label: "Research",
    items: [
      { href: "/newgrad", label: "New Grad 2027", count: "newgrad" },
      { href: "/funded", label: "Recently funded", count: "funded" },
      { href: "/companies", label: "Companies", count: "companies" },
    ],
  },
  {
    label: "Reference",
    items: [
      { href: "/method", label: "Method" },
      { href: "/system", label: "Design system" },
    ],
  },
];

export type NavCounts = Record<string, number | undefined>;
