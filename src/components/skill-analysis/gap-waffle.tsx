import { Figure } from "@/components/viz/figure";
import type { ParetoRow } from "@/lib/skill-analysis";
import { axisSplit } from "@/lib/skill-analysis-figures";

const CELL = 26;
const GAP = 5;
const PER_ROW = 9;

/**
 * `figSplit` (`dashboard.html:2854–2874`) — one square per ranked gap, filled
 * where the gap is bound by legibility (you can already do it) and hollow
 * where it is bound by capability (you cannot yet). "The whole thesis in one
 * look", per the source's own comment.
 *
 * The source hardcodes `var can = 12, cannot = 6`. Both are `pareto` grouped
 * by binding axis, verified against the committed harvest — so this takes the
 * live aggregate via `axisSplit()`, and the number of squares follows
 * `pareto.length` instead of a literal `18` in the loop bound. The literals
 * are currently CORRECT, which is exactly why they were worth replacing: a
 * re-score moves them with nothing to notice it had.
 *
 * Plain sized `<svg>`, not `ChartContainer` — a proportion with no scale is a
 * diagram (the top-level plan's own split), and bug #158 covers why a
 * hand-rolled `<svg>` inside Recharts' `ResponsiveContainer` renders as
 * nothing at all.
 */
export function GapWaffle({ pareto }: { pareto: ParetoRow[] }) {
  const { legibility, capability } = axisSplit(pareto);
  const total = pareto.length;
  const rows = Math.ceil(total / PER_ROW);
  const w = PER_ROW * (CELL + GAP) - GAP;
  const h = rows * (CELL + GAP) - GAP;

  // The source lays out filled-then-hollow by index (`isCan = i < can`)
  // rather than by reading each row's axis, so a filled square is not any
  // particular gap. Preserved: the picture is a proportion, and ordering the
  // squares by rank instead would imply the first nine are the top nine.
  const squares = Array.from({ length: total }, (_, i) => ({
    i,
    x: (i % PER_ROW) * (CELL + GAP),
    y: Math.floor(i / PER_ROW) * (CELL + GAP),
    filled: i < legibility,
  }));

  return (
    <Figure
      claim={
        `Each square is one gap. Filled squares are things you do at the level employers ask ` +
        `for, where nobody can verify it. Those close in days.`
      }
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">Ranked gaps by binding axis</caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Binding axis</th>
              <th className="px-2 py-1 font-medium">Gaps</th>
              <th className="px-2 py-1 font-medium">What it takes</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            <tr>
              <td className="px-2 py-1">Legibility</td>
              <td className="px-2 py-1 tabular-nums">{legibility}</td>
              <td className="px-2 py-1">Days — you can already do it</td>
            </tr>
            <tr>
              <td className="px-2 py-1">Capability</td>
              <td className="px-2 py-1 tabular-nums">{capability}</td>
              <td className="px-2 py-1">Months — you cannot do it yet</td>
            </tr>
          </tbody>
        </table>
      }
    >
      <svg
        viewBox={`0 0 ${w} ${h + 34}`}
        // `max-w-xs` (320px) against a 274-unit viewBox is a 1.17x scale —
        // the source's own `max-width: w * 1.15` (`dashboard.html:2858`).
        // Left unconstrained the squares blow up and the 12.5px legend
        // renders larger than the page's own body text.
        className="h-auto w-full max-w-xs"
        role="img"
        aria-label={
          `${total} gaps. ${legibility} are things you can already do that nobody can see. ` +
          `${capability} you cannot do yet.`
        }
      >
        {squares.map((s) => (
          <rect
            key={s.i}
            x={s.x}
            y={s.y}
            width={CELL}
            height={CELL}
            rx={3}
            fill={s.filled ? "var(--primary)" : "none"}
            stroke={s.filled ? "none" : "var(--muted-foreground)"}
            strokeWidth={s.filled ? 0 : 1.4}
            opacity={s.filled ? 1 : 0.55}
          />
        ))}
        <text x={0} y={h + 20} fontSize={12.5} fontWeight={500} fill="var(--primary)">
          ■ {legibility} you can already do
        </text>
        <text
          x={w}
          y={h + 20}
          textAnchor="end"
          fontSize={12.5}
          fill="var(--muted-foreground)"
        >
          {capability} you cannot yet □
        </text>
      </svg>
    </Figure>
  );
}
