"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/social/start", label: "Start here" },
  { href: "/social/ideas", label: "Idea bank" },
  { href: "/social/books", label: "Book track" },
  { href: "/social/weeks", label: "Twelve weeks" },
  { href: "/social/play", label: "Playbook" },
] as const;

/**
 * Real routes, not client-tab state — every other multi-view section in this
 * app (jobs, pipeline, method) is a route, and `/social/ideas` needs to stay
 * a linkable, bookmarkable URL the way the prototype's `#ideas` hash never
 * was. Styled to read as a tab strip, but built from plain `Link`s: shadcn's
 * `Tabs` renders `TabsTrigger` as a button, not an anchor, so it can't carry
 * a real `href` — the same reason `Rail` is hand-built rather than a nav
 * primitive.
 *
 * No side padding on the links (2026-11-26 unslop): the first label starts on
 * the page title's left edge and the underline is as wide as its label. The
 * gap carries the spacing instead. `skill-analysis-nav.tsx` matches.
 */
export function SocialNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Social" className="border-b">
      <ul className="flex gap-7 overflow-x-auto">
        {TABS.map((tab) => {
          const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative inline-flex items-center whitespace-nowrap py-2.5 text-sm transition-colors",
                  active
                    ? "font-medium text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
