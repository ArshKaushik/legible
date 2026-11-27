"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The width to draw a hand-built SVG at: its box's own width in px, never
 * under `min`.
 *
 * Why (2026-11-26 unslop pass): the Channels and Calendar timelines were
 * drawn at a fixed 720 units and stretched to the full content width, so
 * every label scaled with them: at 1440px a 11.5px label rendered at 19px.
 * Drawing at the measured width keeps one unit = one pixel, so labels keep
 * their size and the extra width goes to the data. Below `min` the drawing
 * scales down as before.
 *
 * `ResizeObserver` reports the first size itself, so no state is set during
 * the effect. Without it (jsdom, the server render) the width stays `min`.
 */
export function useDrawWidth(min: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(min);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => {
      setWidth(Math.max(min, Math.round(entry.contentRect.width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [min]);
  return [ref, width] as const;
}
