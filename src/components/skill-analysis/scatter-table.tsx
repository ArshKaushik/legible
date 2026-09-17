import type { ScatterPoint } from "@/lib/skill-analysis";

const CAP_KEY = [
  "none",
  "aware, cannot execute",
  "can execute with help or AI",
  "independent, can explain the reasoning",
  "sets direction, defends tradeoffs under pushback",
];
const LEG_KEY = [
  "nothing exists",
  "exists but only he knows",
  "mentioned in passing, a reader would miss it",
  "documented but buried or credit-diluted",
  "visible and verifiable in under 90 seconds",
];

/**
 * `scatterTable` (`dashboard.html:3726–3751`) plus the score key that shares
 * its disclosure (`:3680–3691`) — every scored capability, sorted by mass
 * descending then name, which is the source's own order.
 *
 * Lives behind `Figure`'s `tableView` disclosure, the app-wide accessibility
 * pattern from 13b: a scatter plot has no text a screen reader can walk, and
 * the two 0–4 scales are meaningless without the key that defines them.
 */
export function ScatterTable({ scatter }: { scatter: ScatterPoint[] }) {
  const rows = scatter
    .slice()
    .sort((a, b) => b.mass - a.mass || a.capability.localeCompare(b.capability));

  return (
    <div className="flex flex-col gap-4 p-3">
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          ["Capability", CAP_KEY],
          ["Legibility", LEG_KEY],
        ].map(([title, key]) => (
          <div key={title as string}>
            {/* `h3`, not `h4`: this disclosure sits directly under the
                Diagnosis page's own `h2` ("What you can do, against what
                anyone can verify"), so `h4` skipped a level — an axe
                `heading-order` violation caught in 15f's accessibility
                sweep. `h3` is the correct next level regardless of which
                page mounts this table. */}
            <h3 className="text-xs font-semibold">{title as string}</h3>
            <ol className="text-muted-foreground mt-1 flex flex-col gap-0.5 text-xs">
              {(key as string[]).map((t, i) => (
                <li key={t}>
                  <span className="text-foreground mr-1.5 tabular-nums">{i}</span>
                  {t}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>

      <table className="w-full text-xs">
        <caption className="sr-only">
          All {scatter.length} scored capabilities, by gap mass
        </caption>
        <thead className="bg-muted/50">
          <tr className="text-left">
            <th className="px-2 py-1 font-medium">Capability</th>
            <th className="px-2 py-1 font-medium">Family</th>
            <th className="px-2 py-1 text-right font-medium">Cap</th>
            <th className="px-2 py-1 text-right font-medium">Leg</th>
            <th className="px-2 py-1 text-right font-medium">Req</th>
            <th className="px-2 py-1 text-right font-medium">Hard demand</th>
            <th className="px-2 py-1 text-right font-medium">Mass</th>
            <th className="px-2 py-1 font-medium">Binding axis</th>
          </tr>
        </thead>
        <tbody className="[&_tr]:border-t">
          {rows.map((p) => (
            <tr key={p.capability}>
              <td className="px-2 py-1">{p.capability}</td>
              <td className="text-muted-foreground px-2 py-1">{p.group}</td>
              <td className="px-2 py-1 text-right tabular-nums">{p.cap}</td>
              <td className="px-2 py-1 text-right tabular-nums">{p.leg}</td>
              <td className="px-2 py-1 text-right tabular-nums">{p.req}</td>
              <td className="px-2 py-1 text-right tabular-nums">{p.hard_pct}%</td>
              <td className="px-2 py-1 text-right tabular-nums">
                {p.mass ? p.mass.toFixed(2) : "—"}
              </td>
              <td className="px-2 py-1">
                {p.axis === "none" ? (
                  <span className="text-muted-foreground">no gap</span>
                ) : (
                  p.axis
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
