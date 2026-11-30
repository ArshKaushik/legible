import type { Metadata } from "next";
import { Figure } from "@/components/viz/figure";
import { PlatformBars, PlatformBarsTable } from "@/components/viz/platform-bars";
import { StatusBadge } from "@/components/status-badge";
import { PriorityCell } from "@/components/priority";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { STATUSES } from "@/lib/statuses";
import { contrast, verdict } from "@/lib/contrast";
import { getJobs, getMeta } from "@/server/harvest";
import { PageHeader } from "@/components/page-header";
import { count } from "@/lib/labels";

export const metadata: Metadata = { title: "Design system" };

const SEMANTIC = [
  ["background", "foreground"],
  ["card", "card-foreground"],
  ["primary", "primary-foreground"],
  ["secondary", "secondary-foreground"],
  ["muted", "muted-foreground"],
  ["accent", "accent-foreground"],
  ["destructive", "background"],
  // `background`, not `success-foreground` — see the note where
  // `--success-foreground` used to be declared in `globals.css`. Matches
  // `["destructive", "background"]` above: destructive has no `-foreground`
  // token either, because the badge variant tints the background rather
  // than filling it solid, so there is no text-on-solid-fill case to pair.
  ["success", "background"],
] as const;

const CHART = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;

const BADGE_VARIANTS = [
  "default",
  "secondary",
  "destructive",
  "success",
  "outline",
  "ghost",
] as const;

const BUTTON_VARIANTS = [
  "default",
  "secondary",
  "destructive",
  "outline",
  "ghost",
  "link",
] as const;

/**
 * The only two colour claims left to defend, so they get measured — in
 * BOTH modes. `--success` and `--destructive` are declared with genuinely
 * DIFFERENT values in `:root` and `.dark` (unlike the chart tokens, which
 * are identical in both — the fact that got bug #126 wrong when a chart
 * assumed the same lightness relationship held in both modes). Checking
 * only the light-mode hex, as this table did before, left the dark-mode
 * value completely unmeasured on the one page whose job is proving this.
 *
 * Every hex here is the sRGB value a real rendered pixel resolves to,
 * sampled via `getComputedStyle`/canvas in an actual browser in each mode —
 * not converted from the oklch declaration by hand, which is exactly the
 * kind of arithmetic this project's own dark-mode notes warn against
 * ("compositing happens in sRGB, not perceptual space... an oklch lightness
 * mix predicted the wrong answer"). `contrast()` takes hex, so the
 * conversion happens once, here, rather than in the helper.
 */
const COLOUR_CLAIMS = [
  { name: "--success", mode: "light", hex: "#2f6b4f", on: "#ffffff", note: "offer" },
  { name: "--success", mode: "dark", hex: "#5ebc7b", on: "#0a0a0a", note: "offer" },
  { name: "--destructive", mode: "light", hex: "#e7000b", on: "#ffffff", note: "rejected" },
  { name: "--destructive", mode: "dark", hex: "#ff6467", on: "#0a0a0a", note: "rejected" },
] as const;

function Section({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t pt-5">
      <h2 className="text-base font-medium">{title}</h2>
      {lede ? (
        <p className="text-muted-foreground mt-1.5 max-w-prose text-sm">{lede}</p>
      ) : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Swatch({ bg, fg }: { bg: string; fg: string }) {
  return (
    <div className="overflow-hidden rounded-md border">
      <div
        className="flex h-16 items-center justify-center text-xs"
        style={{
          background: `var(--${bg})`,
          color: `var(--${fg})`,
        }}
      >
        Aa
      </div>
      <p className="bg-card border-t px-2 py-1.5 font-mono text-xs">
        --{bg}
      </p>
    </div>
  );
}

export default async function SystemPage() {
  const meta = await getMeta();
  const platforms = Object.entries(meta.by_platform)
    .map(([platform, n]) => ({ platform, n }))
    .sort((a, b) => b.n - a.n);

  // Read the priority distribution rather than hardcoding it. The ramp's whole
  // argument is that the ink budget tracks this distribution inversely, so the
  // moment a re-harvest moves these counts a literal would be making a claim
  // the data no longer supports.
  const jobs = await getJobs();
  const priCounts = [1, 2, 3, 4, 5].map((p) => ({
    pri: p,
    n: jobs.filter((j) => j.pri === p).length,
  }));
  const pct = (n: number) => Math.round((n / jobs.length) * 100);
  const topBand = pct(priCounts[0].n);
  const midBand = pct(priCounts[1].n + priCounts[2].n);

  const allStatuses = ["none", ...STATUSES.map((s) => s.v)] as const;

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader title="Design system" className="mb-8">
        The tokens and variants that actually ship, from the shadcn preset{" "}
        <code className="bg-muted text-foreground rounded px-1 py-0.5 font-mono text-xs">
        b1D0dxoG
        </code>{" "}
        — <span className="font-mono text-xs">base-mira</span>, neutral,
        Geist, small radius. This page exists so drift is something you can
        see rather than discover six components later.
      </PageHeader>

      <div className="flex flex-col gap-8">
        <Section
          title="The signal budget"
          lede="This is the design. Five channels, each with exactly one job, and colour is deliberately last."
        >
          <div className="overflow-hidden rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr className="text-left">
                  <th className="px-3 py-2 font-medium">Channel</th>
                  <th className="px-3 py-2 font-medium">Carries</th>
                  <th className="px-3 py-2 font-medium">Applies to</th>
                </tr>
              </thead>
              <tbody className="[&_td]:px-3 [&_td]:py-2 [&_tr]:border-t">
                <tr>
                  <td>Lucide glyph</td>
                  <td>identity — which of the ten</td>
                  <td className="text-muted-foreground">all 10</td>
                </tr>
                <tr>
                  <td>Fill weight</td>
                  <td>what you must do</td>
                  <td className="text-muted-foreground">4 bands</td>
                </tr>
                <tr>
                  <td>Dashed border</td>
                  <td>provisional</td>
                  <td className="text-muted-foreground">save-later, unverified</td>
                </tr>
                <tr>
                  <td>Strikethrough</td>
                  <td>no longer actionable</td>
                  <td className="text-muted-foreground">rejected, dropped, closed</td>
                </tr>
                <tr>
                  <td>Hue</td>
                  <td>terminal pole — redundant only</td>
                  <td className="text-muted-foreground">rejected, offer</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>

        <Section
          title="Status — ten states"
          lede={`Driven from STATUSES in src/lib/statuses.ts, which also drives the picker, the pipeline grouping and the sort order. They render with their labels everywhere they ship: the ${count(jobs.length)}-row table, the picker, the detail panel and the pipeline.`}
        >
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              {allStatuses.map((v) => (
                <StatusBadge key={v} status={v === "none" ? null : v} />
              ))}
            </div>
            <div>
              <p className="text-muted-foreground mb-2 text-xs">
                Icon only (<code className="font-mono">showLabel=false</code>): the
                compact form, not used on any page today
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {allStatuses.map((v) => (
                  <StatusBadge
                    key={v}
                    status={v === "none" ? null : v}
                    showLabel={false}
                  />
                ))}
              </div>
            </div>
          </div>
        </Section>

        <Section
          title="The greyscale proof"
          lede="The whole claim of this design is that identity is not carried by colour. Here is the same set with all colour removed. If you can still tell the ten states apart, the claim holds."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md border p-4">
              <p className="text-muted-foreground mb-3 text-xs">In colour</p>
              <div className="flex flex-wrap items-center gap-2">
                {allStatuses.map((v) => (
                  <StatusBadge key={v} status={v === "none" ? null : v} />
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((p) => (
                  <PriorityCell key={p} pri={p} />
                ))}
              </div>
            </div>
            <div className="rounded-md border p-4 [filter:grayscale(1)]">
              <p className="text-muted-foreground mb-3 text-xs">Greyscale</p>
              <div className="flex flex-wrap items-center gap-2">
                {allStatuses.map((v) => (
                  <StatusBadge key={v} status={v === "none" ? null : v} />
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((p) => (
                  <PriorityCell key={p} pri={p} />
                ))}
              </div>
            </div>
          </div>
        </Section>

        <Section
          title="Priority — a presence ramp"
          lede={`Solid → tint+ring → flat+ring → ring only → bare digit. Every filled rank is an alpha step of one token, so the ramp stays monotonic in both modes. The ink budget tracks the ${priCounts
            .map((c) => c.n)
            .join("/")} distribution inversely, so P1 at ${topBand}% of rows reads as scarce while P2+P3 at ${midBand}% do not become a smudge.`}
        >
          <div className="flex flex-wrap items-center gap-4">
            {priCounts.map((c) => (
              <div key={c.pri} className="flex items-center gap-2">
                <PriorityCell pri={c.pri} />
                <span className="text-muted-foreground text-xs tabular-nums">
                  {count(c.n)}
                  {c.pri === 1 ? " rows" : ""}
                </span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Semantic tokens">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SEMANTIC.map(([bg, fg]) => (
              <Swatch key={bg} bg={bg} fg={fg} />
            ))}
          </div>
        </Section>

        <Section
          title="Chart tokens"
          lede="chartColor: neutral — pure lightness steps at chroma 0. Charts only. Never used for app semantics, because chartColor is a separate knob from theme and changing it must not repaint the table."
        >
          <div className="flex gap-2">
            {CHART.map((c) => (
              <div key={c} className="flex-1">
                <div
                  className="h-12 rounded-md border"
                  style={{ background: `var(--${c})` }}
                />
                <p className="text-muted-foreground mt-1 font-mono text-xs">
                  {c}
                </p>
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="The colour addition beyond the preset"
          lede="The neutral palette has a negative pole and no positive one, so 'offer' would render identically to 'applied'. --success has one consumer forever, on the same tinted-badge recipe --destructive already uses — a fill tint plus coloured text, never a solid fill needing its own foreground token, which is why --success has no -foreground pair either. Measured in BOTH modes, since --success and --destructive are each declared with genuinely different values in :root and .dark."
        >
          <div className="overflow-hidden rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr className="text-left">
                  <th className="px-3 py-2 font-medium">Token</th>
                  <th className="px-3 py-2 font-medium">Mode</th>
                  <th className="px-3 py-2 font-medium">Consumer</th>
                  <th className="px-3 py-2 font-medium">On background</th>
                </tr>
              </thead>
              <tbody className="[&_td]:px-3 [&_td]:py-2 [&_tr]:border-t">
                {COLOUR_CLAIMS.map((c) => {
                  const r = contrast(c.hex, c.on);
                  const v = verdict(r);
                  return (
                    <tr key={`${c.name}-${c.mode}`}>
                      <td className="font-mono text-xs">{c.name}</td>
                      <td className="text-muted-foreground">{c.mode}</td>
                      <td className="text-muted-foreground">{c.note}</td>
                      <td className="tabular-nums">
                        {r.toFixed(2)}:1{" "}
                        <span
                          className={
                            v === "fails" ? "text-destructive font-medium" : "text-muted-foreground"
                          }
                        >
                          · {v}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Badge and Button variants">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {BADGE_VARIANTS.map((v) => (
                <Badge key={v} variant={v}>
                  {v}
                </Badge>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {BUTTON_VARIANTS.map((v) => (
                <Button key={v} variant={v} size="sm">
                  {v}
                </Button>
              ))}
            </div>
          </div>
        </Section>

        <Section title="Charts">
          <Figure
            claim={`${meta.n_jobs} roles came from ${platforms.length} sources, and ${Math.round(
              (((platforms[0]?.n ?? 0) + (platforms[1]?.n ?? 0)) / meta.n_jobs) * 100
            )}% of them from two.`}
            caption="Roles by platform"
            note="Single series, so no legend: the caption names it. One chart token, because this is magnitude and not identity."
            tableView={<PlatformBarsTable data={platforms} />}
          >
            <PlatformBars data={platforms} />
          </Figure>
        </Section>
      </div>
    </div>
  );
}
