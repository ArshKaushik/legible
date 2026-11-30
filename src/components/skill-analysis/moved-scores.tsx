import { Figure } from "@/components/viz/figure";
import type { MovedScore } from "@/lib/skill-analysis";

const ROW_H = 34;
const PAD_L = 168;
const W = 600;
/** Room right of the "4" tick for each row's reason. 200 clipped the longest
 *  one ("you caught two things the agent missed", ~193 units at 10.5 plus the
 *  14-unit gap) at the drawing's right edge (2026-11-26 unslop pass). */
const RIGHT_RESERVE = 216;
const TICKS = [0, 1, 2, 3, 4];

/** "three"/"one" rather than "3"/"1" — these read inside a sentence. */
const WORDS = ["Nothing", "One", "Two", "Three", "Four", "Five", "Six"];
const word = (n: number) => WORDS[n] ?? String(n);

/**
 * `figMoved` (`dashboard.html:2994–3028`) — what the conversation actually
 * changed, drawn as movement: a hollow dot at the score your notes claimed, a
 * filled dot at the score your answers evidenced, a rule between them.
 *
 * **This is the rewiring phase 15's overview flags as the one hardcoded chart
 * with no existing data path.** The source's four rows live in the function
 * body as a literal array; 15a lifted them into
 * `database/content/skill-analysis/moved-scores.json`, and this reads that.
 * Verified faithful: same four capabilities, same was/now/why, with `k`
 * renamed to `capability`.
 *
 * Lives on the ELICIT view, not Score — `figMoved()` is called from
 * `viewElicit` (`:4389`) and nowhere else. The phase spec puts it under
 * `score/page.tsx`; see the bug report's Phase 15d entry.
 *
 * Both the claim and the accessible name count the directions from the data.
 * The source hardcodes "Three went up… One went down" in its caption and
 * "Four scores changed" in its aria-label — and its own view-level claim
 * disagrees with both (see the bug report), which is what a frozen count
 * eventually does.
 */
export function MovedScores({ rows }: { rows: MovedScore[] }) {
  const h = rows.length * ROW_H + 40;
  const sx = (v: number) => PAD_L + (v / 4) * (W - PAD_L - RIGHT_RESERVE);
  const up = rows.filter((r) => r.now > r.was).length;
  const down = rows.filter((r) => r.now < r.was).length;
  const held = rows.filter((r) => r.now === r.was).length;

  // The source states the direction counts TWICE — here as the figure's
  // caption ("Three went up… One went down") and again as `viewElicit`'s own
  // claim, where they were stale. Deriving both made them near-identical
  // sentences stacked on top of each other, so the count now lives only in
  // the page's claim (the source's own placement for a claim) and the figure
  // says how to read itself. Nothing is lost: the sentence still appears,
  // once, and the counts are still in this figure's accessible name.
  // All lowercase: this clause sits mid-sentence, after an em dash.
  const summary =
    `${word(up).toLowerCase()} went up, ${word(down).toLowerCase()} went down` +
    (held ? `, ${word(held).toLowerCase()} held` : "");

  return (
    <Figure
      claim={`Each line is one score moving from what your notes claimed to what your answers evidenced — ${summary}.`}
      tableView={
        <table className="w-full text-xs">
          <caption className="sr-only">Scores changed by the elicitation</caption>
          <thead className="bg-muted/50">
            <tr className="text-left">
              <th className="px-2 py-1 font-medium">Capability</th>
              <th className="px-2 py-1 text-right font-medium">Notes said</th>
              <th className="px-2 py-1 text-right font-medium">Answers showed</th>
              <th className="px-2 py-1 font-medium">Why</th>
            </tr>
          </thead>
          <tbody className="[&_tr]:border-t">
            {rows.map((r) => (
              <tr key={r.capability}>
                <td className="px-2 py-1">{r.capability}</td>
                <td className="px-2 py-1 text-right tabular-nums">{r.was}</td>
                <td className="px-2 py-1 text-right tabular-nums">{r.now}</td>
                <td className="px-2 py-1">{r.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <svg
        viewBox={`0 0 ${W} ${h}`}
        className="h-auto w-full"
        role="img"
        aria-label={`${word(rows.length)} scores changed after the conversation: ${up} up, ${down} down.`}
      >
        {TICKS.map((t) => (
          <g key={t}>
            <line
              x1={sx(t)}
              y1={20}
              x2={sx(t)}
              y2={h - 22}
              stroke="var(--border)"
              strokeWidth={1}
              opacity={0.55}
            />
            <text
              x={sx(t)}
              y={13}
              textAnchor="middle"
              fontSize={10}
              fill="var(--muted-foreground)"
            >
              {t}
            </text>
          </g>
        ))}

        {rows.map((r, i) => {
          const y = 34 + i * ROW_H;
          const rose = r.now > r.was;
          // Direction is carried by the arrow of movement itself; the colour
          // only reinforces it. `--primary` for a rise, `--destructive` for a
          // fall — the same pairing the Calendar view's checkpoint rule uses,
          // and the reason `--success` stays reserved for `offer`.
          const stroke = rose ? "var(--primary)" : "var(--destructive)";
          return (
            <g key={r.capability}>
              <text
                x={PAD_L - 10}
                y={y + 4}
                textAnchor="end"
                fontSize={11.5}
                fill="var(--foreground)"
              >
                {r.capability}
              </text>
              <line
                x1={sx(r.was)}
                y1={y}
                x2={sx(r.now)}
                y2={y}
                stroke={stroke}
                strokeWidth={2.4}
              />
              <circle
                cx={sx(r.was)}
                cy={y}
                r={4}
                fill="none"
                stroke="var(--muted-foreground)"
                strokeWidth={1.4}
              />
              <circle cx={sx(r.now)} cy={y} r={5.4} fill={stroke} />
              <text
                x={sx(4) + 14}
                y={y + 4}
                fontSize={10.5}
                fill="var(--muted-foreground)"
              >
                {r.why}
              </text>
            </g>
          );
        })}

        <text x={PAD_L} y={h - 6} fontSize={10.5} fill="var(--muted-foreground)">
          ○ what your notes said ● what your answers showed
        </text>
      </svg>
    </Figure>
  );
}
