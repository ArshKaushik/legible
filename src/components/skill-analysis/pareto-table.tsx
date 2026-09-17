import type { ParetoRow } from "@/lib/skill-analysis";
import { pct } from "@/lib/skill-analysis-figures";
import { cn } from "@/lib/utils";

/**
 * `paretoTable` (`dashboard.html:3753–3775`) — all ranked gaps in order, with
 * a rule under the row where cumulative share first passes 80%.
 *
 * That rule is `meta.pareto_boundary_index`, the same embedded index the
 * chart's guide line uses, and it stays embedded: recomputing it in floating
 * point gives 79.999% where the data says 80.0 (the top-level plan's own
 * reason, and the source repeats it at `:3533`).
 */
export function ParetoTable({
  pareto,
  boundaryIndex,
}: {
  pareto: ParetoRow[];
  boundaryIndex: number;
}) {
  return (
    <table className="w-full text-xs">
      <caption className="sr-only">
        All {pareto.length} gaps in rank order, with cumulative share
      </caption>
      <thead className="bg-muted/50">
        <tr className="text-left">
          <th className="px-2 py-1 text-right font-medium">#</th>
          <th className="px-2 py-1 font-medium">Gap</th>
          <th className="px-2 py-1 font-medium">Binding axis</th>
          <th className="px-2 py-1 text-right font-medium">Mass</th>
          <th className="px-2 py-1 text-right font-medium">Share</th>
          <th className="px-2 py-1 text-right font-medium">Cumulative</th>
        </tr>
      </thead>
      <tbody className="[&_tr]:border-t">
        {pareto.map((g, i) => (
          <tr
            key={g.capability}
            className={cn(i === boundaryIndex && "border-b-foreground border-b-2")}
          >
            <td className="text-muted-foreground px-2 py-1 text-right tabular-nums">{i + 1}</td>
            <td className="px-2 py-1">{g.capability}</td>
            <td className="px-2 py-1">{g.axis}</td>
            <td className="px-2 py-1 text-right tabular-nums">{g.mass.toFixed(2)}</td>
            <td className="px-2 py-1 text-right tabular-nums">{pct(g.share)}</td>
            <td className="px-2 py-1 text-right tabular-nums">{pct(g.cum)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
