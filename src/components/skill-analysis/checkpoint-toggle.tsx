"use client";

import { Button } from "@/components/ui/button";
import { useCheck, useSetCheck } from "@/lib/use-status-store";

const OPTIONS = [
  { value: "pass", label: "Passed" },
  { value: "fail", label: "Missed" },
] as const;

/**
 * The per-month Passed/Missed control (`dashboard.html:4240–4251`).
 *
 * **Not a radio group**, which is the trap the phase spec correctly flags:
 * clicking the ALREADY-ACTIVE button clears the month rather than re-setting
 * it (`if (state.checks[m.m] === pair[0]) delete state.checks[m.m]`), so a
 * checkpoint has three states — passed, missed, and not yet judged. A radio
 * group cannot return to its third state once either option is chosen.
 *
 * `aria-pressed` is what carries that to assistive tech, exactly as the
 * source sets it: two independent toggle buttons, not one exclusive choice.
 *
 * **Keyed on `monthKey` (`YYYY-MM`), never the display label.** The source
 * keys `state.checks` by `m.m` — `"Sep 2026"` — which this port's own
 * `ChecksSchema` rejects by design (`schema.ts:103`): a display label sorts
 * wrong and breaks when the formatter changes. 15a added the normalised
 * `key` field precisely so this view never has to re-parse a label.
 */
export function CheckpointToggle({ monthKey }: { monthKey: string }) {
  const current = useCheck(monthKey);
  const { setCheck, pending } = useSetCheck();

  return (
    <div className="mt-2.5 flex gap-2">
      {OPTIONS.map((o) => {
        const active = current === o.value;
        return (
          <Button
            key={o.value}
            type="button"
            size="sm"
            variant={active ? (o.value === "fail" ? "destructive" : "default") : "outline"}
            aria-pressed={active}
            disabled={pending}
            // Clicking the active option clears it — see above.
            onClick={() => setCheck(monthKey, active ? null : o.value)}
          >
            {o.label}
          </Button>
        );
      })}
    </div>
  );
}
