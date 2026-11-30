import { Figure } from "@/components/viz/figure";
import type { ClusterRow } from "@/lib/skill-analysis";
import { clusterLabel, sortClustersByCount } from "@/lib/skill-analysis-corpus";

const ROW_H = 28;
const TRACK_X = 200;
/** 196, not 260: the count and share sit right of the bar, and at 260 they
 *  started at x=470 in a 460-wide drawing, so both were cut off (2026-11-26
 *  unslop pass, bug #253). */
const TRACK_W = 196;

/**
 * The six-cluster bar from `viewMarket` (`dashboard.html:3997–4012`) — the
 * second chart the master plan's original inventory missed (see
 * `FreqChart`'s note on the same correction).
 *
 * `DATA.clusters` ships in archetype-letter order (A–F), not by count — the
 * phase spec's "sorted by n descending" is real work, done here via
 * `sortClustersByCount`, not a description of data already in that shape.
 * Each bar's width is relative to the largest cluster, exactly as the
 * source computes it (`width: 100 * c.n / maxN + '%'`).
 */
export function ClusterChart({ clusters }: { clusters: ClusterRow[] }) {
  const sorted = sortClustersByCount(clusters);
  const maxN = Math.max(...sorted.map((c) => c.n));
  const total = sorted.reduce((s, c) => s + c.n, 0);
  const h = sorted.length * ROW_H + 4;
  const w = 460;

  return (
    <Figure
      claim="Six clusters, by what the req asks for"
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">Job descriptions per archetype cluster</caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Cluster</th>
              <th className="px-2 py-1 text-right font-medium">Count</th>
              <th className="px-2 py-1 text-right font-medium">Share</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            {sorted.map((c) => {
              const { letter, name } = clusterLabel(c.key);
              return (
                <tr key={c.key}>
                  <td className="px-2 py-1">
                    {letter} {name}
                  </td>
                  <td className="px-2 py-1 text-right tabular-nums">{c.n}</td>
                  <td className="px-2 py-1 text-right tabular-nums">
                    {Math.round((100 * c.n) / total)}%
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      }
    >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full max-w-xl"
        role="img"
        aria-label={sorted
          .map((c) => `${clusterLabel(c.key).name}: ${c.n} of ${total}`)
          .join("; ")}
      >
        {sorted.map((c, i) => {
          const { letter, name } = clusterLabel(c.key);
          const y = i * ROW_H;
          const barW = (c.n / maxN) * TRACK_W;
          return (
            <g key={c.key}>
              <text
                x={TRACK_X - 8}
                y={y + 15}
                textAnchor="end"
                fontSize={11.5}
                fill="var(--foreground)"
              >
                {letter}  {name}
              </text>
              <rect
                x={TRACK_X}
                y={y + 4}
                width={barW}
                height={16}
                rx={2}
                fill="var(--primary)"
                opacity={0.85}
              />
              <text
                x={TRACK_X + TRACK_W + 10}
                y={y + 15}
                fontSize={11}
                fill="var(--foreground)"
              >
                {c.n}
              </text>
              <text
                x={TRACK_X + TRACK_W + 34}
                y={y + 15}
                fontSize={11}
                fill="var(--muted-foreground)"
              >
                {Math.round((100 * c.n) / total)}%
              </text>
            </g>
          );
        })}
      </svg>
    </Figure>
  );
}
