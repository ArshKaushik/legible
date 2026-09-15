"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Wired because it is already load-bearing, not as polish.
 *
 * `src/components/ui/sonner.tsx` calls useTheme() and falls back to "system".
 * With no provider mounted that fallback wins, so Sonner follows
 * prefers-color-scheme while the rest of the app is pinned light — meaning on
 * a machine in dark mode, toasts render dark on a light page. Mounting the
 * provider makes the two agree.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
