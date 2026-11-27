"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { groupOfPath, viewsIn, type ViewBadge } from "@/lib/skill-analysis-nav";
import { cn } from "@/lib/utils";

/**
 * The tabs across the top of a Skill page.
 *
 * Until 2026-11-26 this was a second sidebar listing all thirteen views in
 * three groups. The user moved the groups into the main sidebar (Skill →
 * Action, Analysis, Reference), so this now shows only the current group's
 * views, styled like `/social`'s tab strip (`social-nav.tsx`) and built the
 * same way: real `Link`s, because shadcn's `Tabs` triggers are buttons and
 * can't carry an `href`.
 *
 * Badges arrive precomputed from the layout (a server component) because a
 * read-time needs the prose files and a count needs the harvest; neither
 * belongs in a client bundle.
 */
export function SkillAnalysisNav({ badges }: { badges: Record<string, ViewBadge | undefined> }) {
  const pathname = usePathname();
  const group = groupOfPath(pathname);
  if (!group) return null;

  return (
    <nav aria-label={group} className="border-b">
      <ul className="flex gap-1 overflow-x-auto">
        {viewsIn(group).map((view) => {
          const href = `/skill-analysis/${view.slug}`;
          const active = pathname === href;
          const badge = badges[view.slug];
          return (
            <li key={view.slug}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex items-baseline gap-1.5 whitespace-nowrap px-3 py-2.5 text-sm transition-colors",
                  active
                    ? "font-medium text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span>{view.label}</span>{" "}
                {/* The space is load-bearing: without it React glues the
                    badge to the label in the accessible name ("Cuts9"). */}
                {badge ? (
                  <span className="text-xs font-normal tabular-nums text-muted-foreground">
                    {badge.kind === "mins" ? `${badge.value} min` : badge.value}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
