import { Figure } from "@/components/viz/figure";
import type { ScatterPoint } from "@/lib/skill-analysis";
import { quadCounts } from "@/lib/skill-analysis-dates";

const W = 340;
const H = 210;
const PAD = 46;

/**
 * `figTwoByTwo` (`dashboard.html:2877–2905`) — the two questions as a 2×2, so
 * the scatter on the Diagnosis view is readable before you reach it.
 *
 * **This is the rewiring the phase exists for.** The source hardcodes the
 * shaded corner's label as the string `'12 skills here'` (`:2898`). That 12
 * is `quadCounts(scatter, thresh).br` — capability above the threshold,
 * legibility below — and it is live here. 15a measured the split as
 * `tr 14 / br 12 / tl 3 / bl 6`, so the literal is correct today and frozen;
 * `assertSkillAnalysisIntegrity` now also carries the source's own check that
 * the four quadrants still partition all 35 points, because a derived number
 * is only better than a frozen one if the derivation is verified.
 */
export function TwoByTwo({
  scatter,
  thresh,
}: {
  scatter: ScatterPoint[];
  thresh: number;
}) {
  const q = quadCounts(scatter, thresh);
  const x0 = PAD;
  const x1 = W - 12;
  const y0 = 14;
  const y1 = H - PAD;
  const midX = (x0 + x1) / 2;
  const midY = (y0 + y1) / 2;

  const labels = [
    { x: (x0 + x1) * 0.29, y: (y0 + y1) * 0.4, t: "Looks better", sub: "than it is", hot: false },
    { x: (x0 + x1) * 0.74, y: (y0 + y1) * 0.4, t: "Proven", sub: "nothing to do", hot: false },
    { x: (x0 + x1) * 0.29, y: (y0 + y1) * 0.82, t: "Real gaps", sub: "learn it", hot: false },
    {
      x: (x0 + x1) * 0.74,
      y: (y0 + y1) * 0.82,
      t: `${q.br} skills here`,
      sub: "just prove it",
      hot: true,
    },
  ];

  return (
    <Figure
      claim="Every skill gets both questions. The shaded corner is where most of your problem sits."
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">Capabilities per quadrant</caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Quadrant</th>
              <th className="px-2 py-1 font-medium">Capabilities</th>
              <th className="px-2 py-1 font-medium">Gap mass</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            <tr>
              <td className="px-2 py-1">Proven — can do it, can be seen</td>
              <td className="px-2 py-1 tabular-nums">{q.tr}</td>
              <td className="px-2 py-1 tabular-nums">{q.trMass.toFixed(2)}</td>
            </tr>
            <tr>
              <td className="px-2 py-1">You can do it. Nobody can tell.</td>
              <td className="px-2 py-1 tabular-nums">{q.br}</td>
              <td className="px-2 py-1 tabular-nums">{q.brMass.toFixed(2)}</td>
            </tr>
            <tr>
              <td className="px-2 py-1">Looks better than it is</td>
              <td className="px-2 py-1 tabular-nums">{q.tl}</td>
              <td className="px-2 py-1 tabular-nums">{q.tlMass.toFixed(2)}</td>
            </tr>
            <tr>
              <td className="px-2 py-1">Real gaps — cannot do these yet</td>
              <td className="px-2 py-1 tabular-nums">{q.bl}</td>
              <td className="px-2 py-1 tabular-nums">{q.blMass.toFixed(2)}</td>
            </tr>
          </tbody>
        </table>
      }
    >
      <svg
        viewBox={`0 0 ${W} ${H}`}
        // 384px against a 340-unit viewBox ~= the source's own `max-width:400px`
        // (`dashboard.html:2880`), so the 11.5px labels stay at label size.
        className="h-auto w-full max-w-sm"
        role="img"
        aria-label={`Two questions per skill: can you do it, and can anyone check. ${q.br} skills sit in the bottom-right corner — you can do them and nobody can tell.`}
      >
        <rect
          x={midX}
          y={midY}
          width={(x1 - x0) / 2}
          height={(y1 - y0) / 2}
          fill="var(--primary)"
          opacity={0.1}
        />
        <line x1={x0} y1={midY} x2={x1} y2={midY} stroke="var(--border)" strokeWidth={1} />
        <line x1={midX} y1={y0} x2={midX} y2={y1} stroke="var(--border)" strokeWidth={1} />
        {labels.map((L) => (
          <g key={L.t}>
            <text
              x={L.x}
              y={L.y}
              textAnchor="middle"
              fontSize={11.5}
              // Only the corner the chart is about carries 600; the other three
              // are 500, so the shading and the weight point at the same place.
              fontWeight={L.hot ? 600 : 500}
              fill={L.hot ? "var(--primary)" : "var(--foreground)"}
            >
              {L.t}
            </text>
            <text
              x={L.x}
              y={L.y + 14}
              textAnchor="middle"
              fontSize={10.5}
              fill="var(--muted-foreground)"
            >
              {L.sub}
            </text>
          </g>
        ))}
        <text
          x={midX}
          y={H - 14}
          textAnchor="middle"
          fontSize={11}
          fill="var(--muted-foreground)"
        >
          Can you do it →
        </text>
        <text
          x={13}
          y={midY}
          fontSize={11}
          fill="var(--muted-foreground)"
          textAnchor="middle"
          transform={`rotate(-90 13 ${midY})`}
        >
          Can they see it →
        </text>
      </svg>
    </Figure>
  );
}
