/**
 * Nav structure. Grouped by how a view gets used, not by what it contains —
 * dashboard.html proved that grouping matters once there are more than about
 * six destinations.
 */
import { viewsIn, type SkillGroup } from "./skill-analysis-nav";

export type NavItem = {
  href: string;
  label: string;
  /** key into the counts record; omit for views with no meaningful count */
  count?: string;
  /**
   * Other paths that mark this item current. A Skill item links to its
   * group's first tab but is current on every tab in that group.
   */
  match?: string[];
};

export type NavGroup = {
  /** Written in sentence case; the rail sets section headings in capitals. */
  label: string | null;
  items: NavItem[];
};

function skillItem(group: SkillGroup): NavItem {
  const paths = viewsIn(group).map((v) => `/skill-analysis/${v.slug}`);
  return { href: paths[0], label: group, match: paths };
}

/**
 * Restructured 2026-11-26 at the user's request: Work and Research merged
 * into Job; Social stands alone under Home; the skill analysis's secondary
 * sidebar became a Skill section of three items whose views are tabs; the
 * old Reference section became Others.
 */
export const NAV: NavGroup[] = [
  // Home and Social sit above every group, unlabelled.
  {
    label: null,
    items: [
      { href: "/", label: "Home" },
      { href: "/social", label: "Social" },
    ],
  },
  {
    label: "Job",
    items: [
      { href: "/jobs", label: "Open roles", count: "jobs" },
      { href: "/pipeline", label: "Pipeline", count: "pipeline" },
      { href: "/funded", label: "Recently funded", count: "funded" },
      { href: "/newgrad", label: "New Grad 2027", count: "newgrad" },
      { href: "/companies", label: "Companies", count: "companies" },
    ],
  },
  {
    label: "Skill",
    items: [skillItem("Action"), skillItem("Analysis"), skillItem("Reference")],
  },
  {
    label: "Others",
    items: [
      { href: "/method", label: "Method" },
      { href: "/system", label: "Design system" },
    ],
  },
];

/** Whether a nav item is the current page. Home matches only itself. */
export function isActive(item: NavItem, pathname: string): boolean {
  if (item.match) return item.match.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (item.href === "/") return pathname === "/";
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export type NavCounts = Record<string, number | undefined>;
