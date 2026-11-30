"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { RAIL_COOKIE } from "@/lib/rail";
import { usePathname } from "next/navigation";
import { Inbox, PanelLeftClose, PanelLeftOpen, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { NAV, isActive, type NavCounts } from "@/lib/nav";
import type { PendingStatus } from "@/lib/import-resolve";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { RefreshPanel } from "./refresh-panel";

/**
 * The rail.
 *
 * This is a client component purely because active-state nav needs the
 * pathname, and a ROOT layout in App Router is never re-rendered on
 * navigation so it cannot receive one. next/link already ships client JS, so
 * the marginal cost is ~1KB. The page CONTENT views (method, newgrad, funded,
 * companies) remain pure server components with zero client JS.
 */

/** ⌘\ on a Mac, Ctrl+\ elsewhere: the same chord VS Code uses for a side bar. */
const SHORTCUT_LABEL = "⌘\\";

function CollapseButton({ collapsed, onClick }: { collapsed: boolean; onClick: () => void }) {
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size={collapsed ? "icon-sm" : "icon"}
            // No aria-expanded: the stock ghost button shades itself when it
            // is true (styling meant for menu triggers), and the label
            // already says which way it goes.
            aria-label={label}
            onClick={onClick}
            className="text-muted-foreground hidden md:inline-flex"
          />
        }
      >
        <Icon className="size-4" aria-hidden />
      </TooltipTrigger>
      <TooltipContent side="right">
        {label} <span className="text-muted-foreground ml-1">{SHORTCUT_LABEL}</span>
      </TooltipContent>
    </Tooltip>
  );
}

export function Rail({
  counts = {},
  pendingStatus = { kind: "clear" },
  refresh,
  initialCollapsed = false,
}: {
  /** From the cookie, so the server renders the width the user left it at. */
  initialCollapsed?: boolean;
  counts?: NavCounts;
  pendingStatus?: PendingStatus;
  /** Age of the job harvest and whether the refresh button can run here. */
  refresh?: { lastRefreshed: string | null; today: string; available: boolean };
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  // Collapsing is for giving one page the whole screen (the user's ask,
  // 2026-11-26). It stays collapsed across pages and reloads until expanded.
  // No width animation: it is a toggle you may hit many times a day, and
  // DESIGN.md › Motion keeps those instant.
  const toggle = useCallback(() => setCollapsed((c) => !c), []);

  useEffect(() => {
    document.cookie = `${RAIL_COOKIE}=${collapsed ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }, [collapsed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "\\" && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  if (collapsed) {
    // Nothing but a floating button: the page gets the whole width (the
    // user's call, 2026-11-26, replacing a 44px strip). 26px at 4px from
    // the corner, so it ends at 30px, inside the 32px gutter every page
    // keeps: it covers no tab or title (measured on six pages); it has its own surface so it still reads over content
    // scrolled beneath it.
    return (
      <nav aria-label="Main" className="hidden md:block">
        <div className="bg-background fixed top-1 left-1 z-40 rounded-md border shadow-xs">
          <CollapseButton collapsed onClick={toggle} />
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Main"
      className="w-full shrink-0 border-b px-4 py-4 md:sticky md:top-0 md:h-dvh md:w-rail md:overflow-y-auto md:border-r md:border-b-0 md:px-5 md:py-6"
    >
      <div className="mb-6 flex items-start justify-between gap-2">
        <div>
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Legible
          </Link>
          <p className="mt-1 text-xs text-muted-foreground">
            Analyse, plan, apply
          </p>
        </div>
        <div className="-mr-2">
          <CollapseButton collapsed={false} onClick={toggle} />
        </div>
      </div>

      {/* Persistent, not dismissible — this is the whole point. A migration
          that leaves 41 undecided records is progress you cannot see unless
          something keeps saying so. Gone entirely once nothing is pending,
          so it never becomes wallpaper. */}
      {pendingStatus.kind !== "clear" ? (
        <Link
          href="/import"
          aria-current={pathname === "/import" ? "page" : undefined}
          className={cn(
            "mb-6 flex items-start gap-2 rounded-md border border-dashed px-3 py-2 text-xs leading-snug transition-colors hover:bg-accent",
            pendingStatus.kind === "error"
              ? "border-destructive/40 text-destructive"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          {pendingStatus.kind === "error" ? (
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          ) : (
            <Inbox className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          )}
          <span>
            {pendingStatus.kind === "error"
              ? "database/import-pending.json could not be read — open Import"
              : `${pendingStatus.count} imported record${pendingStatus.count === 1 ? "" : "s"} ` +
                `still need${pendingStatus.count === 1 ? "s" : ""} a home`}
          </span>
        </Link>
      ) : null}

      <div className="flex flex-wrap gap-x-4 gap-y-6 md:flex-col md:gap-y-6">
        {NAV.map((group) => (
          <div key={group.label ?? "root"}>
            {group.label ? (
              // Capitals at 10px so a heading never reads as a link: the
              // user's call (2026-11-26), and the one exception to the
              // sentence-case rule in DESIGN.md. Written in sentence case in
              // nav.ts, so a screen reader says "Job", not "J-O-B".
              <p className="mb-2 hidden text-[0.625rem] font-medium uppercase tracking-wider text-muted-foreground md:block">
                {group.label}
              </p>
            ) : null}
            <ul className="flex flex-wrap gap-x-3 gap-y-0.5 md:flex-col">
              {group.items.map((item) => {
                const active = isActive(item, pathname);
                const count = item.count ? counts[item.count] : undefined;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-baseline gap-2 rounded-md py-1.5 text-sm transition-colors md:-mx-2 md:px-2",
                        active
                          ? "font-medium text-foreground md:bg-accent"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <span>{item.label}</span>{" "}
                      {/* Same fix as `skill-analysis-nav.tsx`: without an
                          explicit space React glues the count to the label
                          in the accessible name ("Open roles841"). Found
                          while building the second nav; identical defect
                          here, one character to fix. */}
                      {count !== undefined ? (
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {count}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>

      <div className="mt-6 hidden border-t pt-3 md:block">
        {refresh ? <RefreshPanel {...refresh} /> : null}
        <ThemeToggle />
      </div>
    </nav>
  );
}
