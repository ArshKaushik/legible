"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Inbox, TriangleAlert } from "lucide-react";
import { NAV, type NavCounts } from "@/lib/nav";
import type { PendingStatus } from "@/lib/import-resolve";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme/theme-toggle";

/**
 * The rail.
 *
 * This is a client component purely because active-state nav needs the
 * pathname, and a ROOT layout in App Router is never re-rendered on
 * navigation so it cannot receive one. next/link already ships client JS, so
 * the marginal cost is ~1KB. The page CONTENT views (method, newgrad, funded,
 * companies) remain pure server components with zero client JS.
 */
export function Rail({
  counts = {},
  pendingStatus = { kind: "clear" },
}: {
  counts?: NavCounts;
  pendingStatus?: PendingStatus;
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="w-full shrink-0 border-b px-4 py-4 md:sticky md:top-0 md:h-dvh md:w-rail md:overflow-y-auto md:border-r md:border-b-0 md:px-5 md:py-6"
    >
      <div className="mb-6">
        <Link
          href="/jobs"
          className="text-lg font-semibold tracking-tight text-foreground"
        >
          Legible
        </Link>
        <p className="mt-1 text-xs text-muted-foreground">
          70% of the gap was visibility
        </p>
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
            "mb-6 flex items-start gap-2 rounded-md border border-dashed px-2.5 py-2 text-xs leading-snug transition-colors hover:bg-accent",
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

      <div className="flex flex-wrap gap-x-4 gap-y-5 md:flex-col md:gap-y-5">
        {NAV.map((group) => (
          <div key={group.label ?? "root"}>
            {group.label ? (
              <p className="mb-1.5 hidden text-xs font-medium uppercase tracking-wider text-muted-foreground md:block">
                {group.label}
              </p>
            ) : null}
            <ul className="flex flex-wrap gap-x-3 gap-y-0.5 md:flex-col">
              {group.items.map((item) => {
                const active =
                  pathname === item.href || pathname.startsWith(`${item.href}/`);
                const count = item.count ? counts[item.count] : undefined;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-baseline gap-2 rounded-md py-1 text-sm transition-colors md:-mx-2 md:px-2",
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
        <ThemeToggle />
      </div>
    </nav>
  );
}
