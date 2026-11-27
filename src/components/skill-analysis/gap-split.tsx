import { plural } from "@/lib/labels";

/**
 * The legibility/capability proportion (`viewNow`'s `.split`,
 * `dashboard.html:3089–3111`). A hand-built diagram, not a chart — two
 * segments summing to 100% with no axis, the same "anything with a scale
 * goes through ChartContainer, a proportion is a diagram" rule the
 * waffle/2×2 already follow on the job board side of this app.
 */
export function GapSplit({
  legibilityShare,
  capabilityShare,
  legibilityCount,
}: {
  legibilityShare: number;
  capabilityShare: number;
  /** `quadCounts(...).br` — capabilities you can already do that nothing shows. */
  legibilityCount: number;
}) {
  return (
    <div
      role="img"
      aria-label={
        `${legibilityShare}% of gap mass is bound by legibility across ${legibilityCount} ` +
        `capabilities; ${capabilityShare}% is bound by capability.`
      }
      className="flex overflow-hidden rounded-md border"
    >
      <div className="bg-primary/10 flex-1 p-4" style={{ flexGrow: legibilityShare }}>
        <p className="text-2xl font-medium tabular-nums">{legibilityShare}%</p>
        <p className="text-sm font-medium">Legibility</p>
        <p className="text-muted-foreground mt-1 text-sm">
          {plural(legibilityCount, "capability", "capabilities")} you can already do that no artifact shows. These close in
          days.
        </p>
      </div>
      <div className="flex-1 border-l p-4" style={{ flexGrow: capabilityShare }}>
        <p className="text-2xl font-medium tabular-nums">{capabilityShare}%</p>
        <p className="text-sm font-medium">Capability</p>
        <p className="text-muted-foreground mt-1 text-sm">
          Things you cannot do yet. These close in months.
        </p>
      </div>
    </div>
  );
}
