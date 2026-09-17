"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { useMoveDone, useSetMoveDone } from "@/lib/use-status-store";
import { cn } from "@/lib/utils";

/**
 * The one interactive control shared by `/skill-analysis/now` (the top-3
 * compact rows) and `/skill-analysis/queue` (all six) — the prototype's own
 * `isDone`/`setDone` are used in exactly those two views
 * (`dashboard.html:3162–3166`, `:3241–3245`) and nowhere else. `viewMoves`
 * renders NO checkbox at all, despite the phase spec originally assigning
 * the interactive-state role to it — see the bug report's Phase 15b entry.
 */
export function MoveCheckbox({ id }: { id: string }) {
  const done = useMoveDone(id);
  const { setMoveDone, pending } = useSetMoveDone();

  return (
    <Checkbox
      checked={done}
      disabled={pending}
      aria-label={`Mark ${id} done`}
      className={cn(pending && "opacity-70")}
      onCheckedChange={(checked) => setMoveDone(id, checked === true)}
    />
  );
}
