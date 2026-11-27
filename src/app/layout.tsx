import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Agentation } from "agentation";
import { DataToggle } from "@/components/dev/data-toggle";
import { Geist, Geist_Mono } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Rail } from "@/components/rail/rail";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { readState } from "@/lib/db";
import { getPendingStatus } from "@/server/pending";
import { getMeta } from "@/server/harvest";
import { refreshAvailable } from "@/server/refresh";
import { StatusProvider } from "@/lib/use-status-store";
import { cn } from "@/lib/utils";
import "./globals.css";

/**
 * Every route reads mutable local files — `database/harvest/` (rewritten by
 * `pnpm refresh`) and `database/state.json` (rewritten by every status
 * change) — so nothing here may be baked at build time.
 *
 * This closes bug-report #29, which was deferred to this phase precisely
 * because status is what makes it matter: until now a stale prerender only
 * meant a stale harvest under `pnpm start`; from here it would also mean a
 * status you set not appearing at all. Declared in the LAYOUT so it applies
 * to every segment below it, rather than as a line each new page has to
 * remember to repeat.
 */
export const dynamic = "force-dynamic";

/**
 * The font variables are deliberately NOT named `--font-sans`/`--font-mono`.
 *
 * `@theme inline` inlines the value text, so mapping `--font-sans: var(--font-sans)`
 * makes the utility resolve against itself. Naming the next/font variables
 * `--font-geist-*` and pointing `@theme inline`'s `--font-sans` at them keeps one
 * level of indirection, which is what actually resolves at runtime.
 *
 * The variable classNames go on <html>, not <body> — the documented shadcn trap.
 */
const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: { default: "Legible", template: "%s · Legible" },
  description:
    "Analyse, plan, apply: a design job board, skill-gap workbench and application tracker.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Seeded once, here, rather than per-page: a layout does not re-render on
  // navigation, so `/jobs` and `/pipeline` share this read instead of each
  // fetching their own copy.
  const initialState = await readState();
  const pendingStatus = await getPendingStatus();
  // The harvest may be missing on a fresh checkout; the rail then says so
  // instead of the whole layout failing.
  const lastRefreshed = await getMeta()
    .then((m) => m.importedAt ?? null)
    .catch(() => null);
  const refresh = {
    lastRefreshed,
    // LOCAL date, like the importer's `date.today()` that stamps importedAt.
    // toISOString() is UTC, which called today's import "yesterday" every
    // evening in New York (found on the real button, 2026-11-25 20:26 EST).
    today: new Date().toLocaleDateString("en-CA"),
    available: refreshAvailable(),
  };

  return (
    <html
      lang="en"
      className={cn(geistSans.variable, geistMono.variable)}
      suppressHydrationWarning
    >
      <body className="min-h-dvh">
        {/* NuqsAdapter — easy to miss in Next 16's App Router. Every
            useQueryState/useQueryStates call in the tree needs this above it. */}
        <NuqsAdapter>
          <ThemeProvider>
            <StatusProvider initialState={initialState}>
              <TooltipProvider delay={200}>
                <a
                  href="#main"
                  className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
                >
                  Skip to content
                </a>
                <div className="flex min-h-dvh flex-col md:flex-row">
                  <Rail pendingStatus={pendingStatus} refresh={refresh} />
                  <main id="main" className="min-w-0 flex-1">
                    {children}
                  </main>
                </div>
                <Toaster position="bottom-right" />
              </TooltipProvider>
            </StatusProvider>
          </ThemeProvider>
        </NuqsAdapter>
        {process.env.NODE_ENV === "development" && <Agentation />}
        {/* Dev-only break-ui stress toggle (?data=worst|empty|one|huge). */}
        {process.env.NODE_ENV === "development" && (
          <Suspense fallback={null}>
            <DataToggle />
          </Suspense>
        )}
      </body>
    </html>
  );
}
