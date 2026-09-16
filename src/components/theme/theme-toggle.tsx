"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

const ORDER = ["system", "light", "dark"] as const;
const ICON = { system: Monitor, light: Sun, dark: Moon } as const;
const LABEL = { system: "System", light: "Light", dark: "Dark" } as const;

/**
 * False while server-rendering and during the hydration render, true after.
 *
 * This is the classic `mounted` flag, but expressed as what it actually is:
 * a value that differs between server and client. The `useState` + `useEffect`
 * form sets state during an effect, which schedules a second render pass and
 * is what `react-hooks/set-state-in-effect` flags; `useSyncExternalStore`
 * gives React both snapshots up front. The store never changes, so the
 * subscribe callback is a no-op.
 */
const neverChanges = () => () => {};
function useIsHydrated() {
  return useSyncExternalStore(
    neverChanges,
    () => true,
    () => false
  );
}

export function ThemeToggle() {
  const { theme = "system", setTheme } = useTheme();

  // next-themes cannot know the resolved theme until after hydration, so
  // rendering the icon before then guarantees a mismatch. Reserve the space
  // instead of shifting layout when it appears.
  const mounted = useIsHydrated();

  const current = (ORDER as readonly string[]).includes(theme)
    ? (theme as (typeof ORDER)[number])
    : "system";
  const Icon = ICON[current];

  return (
    <Button
      variant="ghost"
      size="sm"
      className="text-muted-foreground hover:text-foreground -mx-2 h-8 w-full justify-start gap-2 px-2"
      onClick={() => setTheme(ORDER[(ORDER.indexOf(current) + 1) % ORDER.length])}
      aria-label={`Theme: ${LABEL[current]}. Click to change.`}
    >
      {mounted ? <Icon className="size-4" /> : <span className="size-4" />}
      <span className="text-xs">{mounted ? LABEL[current] : "Theme"}</span>
    </Button>
  );
}
