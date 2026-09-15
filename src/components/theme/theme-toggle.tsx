"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

const ORDER = ["system", "light", "dark"] as const;
const ICON = { system: Monitor, light: Sun, dark: Moon } as const;
const LABEL = { system: "System", light: "Light", dark: "Dark" } as const;

export function ThemeToggle() {
  const { theme = "system", setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // next-themes cannot know the resolved theme until after hydration, so
  // rendering the icon before mount guarantees a mismatch. Reserve the space
  // instead of shifting layout when it appears.
  useEffect(() => setMounted(true), []);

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
