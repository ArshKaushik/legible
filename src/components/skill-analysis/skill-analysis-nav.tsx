"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SKILL_ANALYSIS_GROUPS,
  SKILL_ANALYSIS_VIEWS,
  type ViewBadge,
} from "@/lib/skill-analysis-nav";
import { cn } from "@/lib/utils";

/**
 * Thirteen views in three groups, the same grouping the prototype used
 * (`dashboard.html:4433`) — "grouping matters once there are more than about
 * six destinations", as `nav.ts`'s own doc comment puts it, citing this very
 * document.
 *
 * A sidebar rather than `/social`'s tab strip: thirteen tabs in three
 * labelled groups is not a tab strip, and this is a desktop-only tool with
 * room for a second rail. Real `Link`s with `aria-current`, same as `Rail`
 * and `SocialNav` — and for the same reason neither uses a nav primitive.
 *
 * Badges arrive precomputed from the layout (a server component) because a
 * read-time needs the prose files and a count needs the harvest; neither
 * belongs in a client bundle.
 */
export function SkillAnalysisNav({ badges }: { badges: Record<string, ViewBadge | undefined> }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Skill analysis" className="flex flex-col gap-5">
      {SKILL_ANALYSIS_GROUPS.map((group) => (
        <div key={group}>
          <p className="text-muted-foreground mb-1.5 text-xs font-medium tracking-wider uppercase">
            {group}
          </p>
          <ul className="flex flex-col">
            {SKILL_ANALYSIS_VIEWS.filter((v) => v.group === group).map((view) => {
              const href = `/skill-analysis/${view.slug}`;
              const active = pathname === href;
              const badge = badges[view.slug];
              return (
                <li key={view.slug}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "-mx-2 flex items-baseline justify-between gap-2 rounded-md px-2 py-1 text-sm transition-colors",
                      active
                        ? "bg-accent font-medium text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span>{view.label}</span>{" "}
                    {/* The space is load-bearing, not formatting: React
                        strips whitespace between adjacent JSX elements, and
                        without it the accessible name computes as "Cuts9"
                        and "Elicitation14 min" — a screen reader reads the
                        badge glued to the label. Whitespace-only text nodes
                        are not rendered as flex items, so it costs nothing
                        visually. */}
                    {badge ? (
                      <span className="text-muted-foreground text-xs tabular-nums">
                        {badge.kind === "mins" ? `${badge.value} min` : badge.value}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
