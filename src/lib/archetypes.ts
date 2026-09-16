/**
 * The A–F archetype clusters, with real labels — not bare letters.
 *
 * Verbatim from `analysis/archetype-clusters.md:9-14`. `arch` on a `JobRow` is
 * one of these six letters; the filter that reads it has existed since the
 * prototype (`F.arch` is checked in `pass()`) but the UI never exposed a
 * control for it, so it always evaluated true. A bare-letter select is a fix
 * nobody uses — nobody remembers what "C" means at a glance — so this map is
 * what makes the control legible.
 */
export const ARCHETYPES = {
  A: "PD, no code expected",
  B: "PD, prototyping expected",
  C: "PD, ships production code",
  D: "Design engineer",
  E: "AI product designer",
  F: "Design systems",
} as const;

export type Archetype = keyof typeof ARCHETYPES;

export function archetypeLabel(code: string | null | undefined): string {
  if (!code) return "—";
  return ARCHETYPES[code as Archetype] ?? code;
}

export const ARCHETYPE_CODES = Object.keys(ARCHETYPES) as Archetype[];
