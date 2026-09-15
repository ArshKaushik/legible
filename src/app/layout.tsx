import type { Metadata, Viewport } from "next";
import { Rail } from "@/components/rail/rail";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Legible",
    template: "%s · Legible",
  },
  description:
    "A job board and skill-gap workbench. 70% of the gap was visibility, not skill.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <TooltipProvider delayDuration={200}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-sm focus:bg-ink focus:px-3 focus:py-2 focus:text-ui focus:text-paper"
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
      </body>
    </html>
  );
}
