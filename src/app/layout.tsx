import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Rail } from "@/components/rail/rail";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { cn } from "@/lib/utils";
import "./globals.css";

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
    "A job board and skill-gap workbench. 70% of the gap was visibility, not skill.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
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
            <TooltipProvider delay={200}>
              <a
                href="#main"
                className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
              >
                Skip to content
              </a>
              <div className="flex min-h-dvh flex-col md:flex-row">
                <Rail />
                <main id="main" className="min-w-0 flex-1">
                  {children}
                </main>
              </div>
              <Toaster position="bottom-right" />
            </TooltipProvider>
          </ThemeProvider>
        </NuqsAdapter>
      </body>
    </html>
  );
}
