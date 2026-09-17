"use client";

import {
  CartesianGrid,
  LabelList,
  ReferenceArea,
  ReferenceLine,
  Scatter,
  ScatterChart,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { Figure } from "@/components/viz/figure";
import type { ScatterPoint } from "@/lib/skill-analysis";
import { quadCounts } from "@/lib/skill-analysis-dates";
import { ScatterTable } from "./scatter-table";

/**
 * `drawScatter` (`dashboard.html:3328–3513`) — capability against
 * legibility for all 35 scored capabilities, the analytical centre of the
 * whole document.
 *
 * Recharts here, not a hand-rolled `<svg>`: this one genuinely has two
 * numeric scales, and `ScatterChart` + `ZAxis` gives the mass encoding for
 * free (below). The three DIAGRAMS in this phase stay hand-built, per the
 * top-level plan's own split.
 *
 * Four details that are ports rather than choices:
 *
 *   - **The domain is −0.72 to 4.72**, not 0 to 4 (`dashboard.html:3335`).
 *     The phase spec says "axes 0–4 both", which is only true of the visible
 *     TICKS. That extra margin is what the four corner quadrant labels sit
 *     in, and a jittered point already reaches x = 4.191, which a [0,4]
 *     domain would clip.
 *   - **`x`/`y` are read, never recomputed.** They are the prototype's own
 *     `scatterLayout()` output, precomputed in 15a: 35 integer points on a
 *     5×5 grid collide by construction, so seven collision groups would
 *     draw as single points if `cap`/`leg` were plotted directly.
 *   - **Mass is area, not radius.** The source's `r = 4.4 + 7 * sqrt(mass /
 *     maxMass)` is exactly "area proportional to mass", which is the
 *     perceptually correct encoding and what `ZAxis`'s `range` (a range of
 *     AREAS) does natively.
 *   - **No-gap points are hollow.** 17 of the 35 have zero mass and no
 *     binding axis; drawing them filled would imply a gap that is not there.
 *
 * The two binding axes are told apart by two lightness steps rather than two
 * hues — the neutral preset has no second hue, and the top-level plan
 * explicitly dropped the old two-hue `--leg`/`--cap` palette. A large
 * lightness gap is CVD-safe by construction, and identity is additionally
 * carried by the legend, the tooltip and the table view, so colour is never
 * doing the work alone.
 *
 * Measured, not assumed (`getComputedStyle` on the rendered page, both
 * modes). All five chart tokens are one greyscale lightness ramp and carry
 * the SAME value in `:root` and `.dark` — L* 84.9 / 48.5 / 34.9 / 27.0 /
 * 15.2 for `--chart-1`…`--chart-5`, against a background of L* 100 light and
 * L* 2.8 dark. That is the phase-12a finding, and it decides this pairing:
 *
 *   - **legibility swaps** `--chart-5` (L 15, the darkest step) in light for
 *     `--chart-1` (L 85, the lightest) in dark, so the series carrying 70% of
 *     gap mass is the most prominent mark on the page in BOTH modes.
 *   - **capability does not swap.** `--chart-2` at L 48.5 is mid-grey, which
 *     holds ΔL 51 against white and ΔL 46 against near-black — legible in
 *     either mode from one value.
 *
 * That leaves ΔL 33 between the two series in light mode and ΔL 36 in dark.
 * A first attempt used `--chart-4`/`--chart-2` (ΔL 21) and the two series
 * were not tellable apart in the rendered screenshot. Lightness separation
 * is also CVD-invariant, which is what makes a greyscale ramp an acceptable
 * carrier for two categories at all.
 */
const config = {
  legibility: {
    label: "legibility-bound gap",
    theme: { light: "var(--chart-5)", dark: "var(--chart-1)" },
  },
  capability: {
    label: "capability-bound gap",
    theme: { light: "var(--chart-2)", dark: "var(--chart-2)" },
  },
} satisfies ChartConfig;

/** The four capabilities the source names directly (`dashboard.html:3317–3326`),
 *  with its own two shortenings. Everything else is identified on hover and in
 *  the table — a name on all 35 would be unreadable. */
const SHORT: Record<string, string> = {
  "MCP authoring (his headline artifact)": "MCP authoring",
  "Figma proficiency": "Figma",
};
const LABELLED = new Set([
  "autonomy in ambiguity",
  "Figma proficiency",
  "MCP authoring (his headline artifact)",
  "visual & UI craft",
]);

const D0 = -0.72;
const D1 = 4.72;
const TICKS = [0, 1, 2, 3, 4];

type Row = ScatterPoint & { label?: string };

function prepare(points: ScatterPoint[], axis: string): Row[] {
  return points
    .filter((p) => p.axis === axis)
    .map((p) => ({ ...p, label: LABELLED.has(p.capability) ? (SHORT[p.capability] ?? p.capability) : undefined }));
}

function ScatterTip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: ScatterPoint }[];
}) {
  // Reads `payload[0].payload` — the original datum — rather than going
  // through `ChartTooltipContent`'s config-keyed label resolution, which
  // returns `undefined` when the config keys do not match the `dataKey`
  // (bug #128, found the hard way on the fit histogram).
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="bg-background border-border grid gap-1 rounded-md border px-2.5 py-1.5 text-xs shadow-md">
      <p className="text-foreground font-medium">{p.capability}</p>
      <p className="text-muted-foreground tabular-nums">
        capability {p.cap} · legibility {p.leg} · required {p.req}
      </p>
      <p className="text-muted-foreground tabular-nums">
        {p.hard_pct}% of the corpus asks for it as a hard requirement
      </p>
      <p className="text-muted-foreground">
        {p.mass > 0 ? `gap mass ${p.mass.toFixed(2)}, bound by ${p.axis}` : "no gap"}
      </p>
    </div>
  );
}

/**
 * A quadrant's count and name, drawn in the corner margin the −0.72…4.72
 * domain leaves free — the source's own `quadLabel`
 * (`dashboard.html:3404–3434`).
 *
 * Passed to `ReferenceArea`'s `label` as an ELEMENT rather than a render
 * function: Recharts clones it with the area's own pixel `viewBox`, which is
 * what places the text, and a named component satisfies
 * `react/display-name` where an inline arrow does not.
 */
function QuadLabel({
  count,
  name,
  corner,
  viewBox,
}: {
  count: number;
  name: string;
  corner: "tl" | "tr" | "bl" | "br";
  viewBox?: { x?: number; y?: number; width?: number; height?: number };
}) {
  const right = corner === "tr" || corner === "br";
  const bottom = corner === "bl" || corner === "br";
  const vb = viewBox ?? {};
  const x = (vb.x ?? 0) + (right ? (vb.width ?? 0) - 6 : 6);
  const y = bottom ? (vb.y ?? 0) + (vb.height ?? 0) - 24 : (vb.y ?? 0) + 20;
  return (
    <text
      x={x}
      y={y}
      textAnchor={right ? "end" : "start"}
      fill="var(--muted-foreground)"
      className="pointer-events-none"
    >
      <tspan fontSize={20} fontWeight={600} fill="var(--foreground)">
        {count}
      </tspan>
      <tspan x={x} dy={15} fontSize={11.5}>
        {name}
      </tspan>
    </text>
  );
}

export function CapabilityScatter({
  scatter,
  thresh,
  legibilityShare,
}: {
  scatter: ScatterPoint[];
  thresh: number;
  legibilityShare: number;
}) {
  const q = quadCounts(scatter, thresh);
  const maxMass = scatter.reduce((m, p) => Math.max(m, p.mass), 0);

  return (
    <Figure
      claim={
        `${q.br} of ${scatter.length} capabilities sit bottom right: you can already do them ` +
        `and nothing on paper says so. That box holds ${legibilityShare}% of all gap mass.`
      }
      note={
        "Each dot is one skill. Right means you can do it. Up means someone could verify it in " +
        "90 seconds. Bigger dots cost you more. The shaded box bottom-right is the whole point: " +
        "things you can already do that nobody can see. Hover any dot."
      }
      tableView={<ScatterTable scatter={scatter} />}
    >
      <div className="text-muted-foreground mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {/* Inline `style` rather than an arbitrary-value background utility:
            these variables are injected per-chart by `ChartStyle` at
            runtime, and such a utility is also exactly the drift audit
            check 27 exists to catch.

            Do NOT write the utility form in a comment either — Tailwind v4's
            scanner reads raw file text and does not skip comments, so merely
            naming one here generates it, and a wildcard inside the brackets
            compiles to invalid CSS that fails the whole stylesheet. Cost one
            round of a 500 on this page to find out. */}
        <span className="flex items-center gap-1.5">
          <i
            className="size-2.5 rounded-full"
            style={{ background: "var(--color-legibility)" }}
            aria-hidden
          />
          legibility-bound gap
        </span>
        <span className="flex items-center gap-1.5">
          <i
            className="size-2.5 rounded-full"
            style={{ background: "var(--color-capability)" }}
            aria-hidden
          />
          capability-bound gap
        </span>
        <span className="flex items-center gap-1.5">
          <i className="border-muted-foreground size-2.5 rounded-full border" aria-hidden />
          no gap
        </span>
        <span>Dot area is gap mass. The dividing lines are at {thresh}.</span>
      </div>

      {/* `aspect-square`, a stock class, rather than the source's 0.74
          height-to-width ratio (`dashboard.html:3332`). Both axes carry the
          SAME 0–4 scale, so equal pixels per unit is the honest rendering:
          it makes each quadrant read as a true quarter of the space, which
          is the whole point of the shaded corner. The source's wider box was
          a screen-fit decision, and it squashes the vertical axis. */}
      <ChartContainer config={config} className="aspect-square w-full">
        <ScatterChart margin={{ top: 8, right: 12, bottom: 16, left: 4 }}>
          {/* The one tinted region on the page: the quadrant the analysis is
              about — capability above the line, legibility below. */}
          <ReferenceArea
            x1={thresh}
            x2={D1}
            y1={D0}
            y2={thresh}
            fill="var(--primary)"
            fillOpacity={0.07}
            ifOverflow="visible"
          />
          <CartesianGrid stroke="var(--border)" strokeOpacity={0.55} />
          <XAxis
            type="number"
            dataKey="x"
            domain={[D0, D1]}
            ticks={TICKS}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            label={{
              value: "How well you can actually do it →",
              position: "insideBottom",
              offset: -12,
              style: { fontSize: 11.5, fill: "var(--muted-foreground)" },
            }}
          />
          <YAxis
            type="number"
            dataKey="y"
            domain={[D0, D1]}
            ticks={TICKS}
            tickLine={false}
            axisLine={{ stroke: "var(--border)" }}
            tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            width={30}
            label={{
              value: "How easily a hiring manager can check →",
              angle: -90,
              position: "insideLeft",
              style: { fontSize: 11.5, fill: "var(--muted-foreground)", textAnchor: "middle" },
            }}
          />
          {/* `range` is a range of AREAS, so mass maps to area exactly as the
              source's `sqrt`-of-mass radius did. */}
          <ZAxis type="number" dataKey="mass" domain={[0, maxMass]} range={[55, 420]} />

          <ReferenceLine x={thresh} stroke="var(--foreground)" strokeWidth={1.25} />
          <ReferenceLine y={thresh} stroke="var(--foreground)" strokeWidth={1.25} />

          {/* Count + name per quadrant, as numerals. 35 integer points on a
              5x5 grid collide by construction, so a reader who counts dots
              under-reports the finding — the top-level plan's own rule. */}
          <ReferenceArea
            x1={D0}
            x2={thresh}
            y1={thresh}
            y2={D1}
            fill="none"
            ifOverflow="visible"
            label={<QuadLabel count={q.tl} name="Looks better than it is" corner="tl" />}
          />
          <ReferenceArea
            x1={thresh}
            x2={D1}
            y1={thresh}
            y2={D1}
            fill="none"
            ifOverflow="visible"
            label={<QuadLabel count={q.tr} name="Proven" corner="tr" />}
          />
          <ReferenceArea
            x1={D0}
            x2={thresh}
            y1={D0}
            y2={thresh}
            fill="none"
            ifOverflow="visible"
            label={<QuadLabel count={q.bl} name="Real gaps" corner="bl" />}
          />
          <ReferenceArea
            x1={thresh}
            x2={D1}
            y1={D0}
            y2={thresh}
            fill="none"
            ifOverflow="visible"
            label={<QuadLabel count={q.br} name="You can do it. Nobody can tell." corner="br" />}
          />

          <ChartTooltip cursor={false} content={<ScatterTip />} />

          <Scatter
            name="no gap"
            data={prepare(scatter, "none")}
            fill="none"
            stroke="var(--muted-foreground)"
            strokeWidth={1.3}
            fillOpacity={0}
            opacity={0.55}
            isAnimationActive={false}
          />
          <Scatter
            name="capability-bound gap"
            data={prepare(scatter, "capability")}
            fill="var(--color-capability)"
            stroke="var(--background)"
            strokeWidth={1.5}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="label"
              position="right"
              offset={9}
              className="fill-foreground"
              fontSize={12}
              fontWeight={600}
            />
          </Scatter>
          <Scatter
            name="legibility-bound gap"
            data={prepare(scatter, "legibility")}
            fill="var(--color-legibility)"
            stroke="var(--background)"
            strokeWidth={1.5}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="label"
              position="right"
              offset={9}
              className="fill-foreground"
              fontSize={12}
              fontWeight={600}
            />
          </Scatter>
        </ScatterChart>
      </ChartContainer>
    </Figure>
  );
}
