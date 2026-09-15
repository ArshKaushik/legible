import type { Metadata } from "next";
import { Figure } from "@/components/viz/figure";
import { PlatformBars } from "@/components/viz/platform-bars";
import { contrast, verdict } from "@/lib/contrast";
import { STATUSES } from "@/lib/statuses";
import { frictionTag, liveTag, priorityChip, statusChip } from "@/lib/chips";
import { getMeta } from "@/server/harvest";

export const metadata: Metadata = { title: "Design system" };

const PAPER = "#e9e9e3";

const INK = [
  { name: "--ink", hex: "#1d2321", use: "primary text" },
  { name: "--ink-2", hex: "#5d645f", use: "secondary text" },
  {
    name: "--ink-3",
    hex: "#8a908b",
    use: "NOT text — gridlines, axis rules, disabled marks",
  },
] as const;

const HUES = [
  { name: "--leg", hex: "#5340b8", use: "accent · categorical 1" },
  { name: "--cap", hex: "#9e5a0c", use: "warn · categorical 2 · fill only" },
  {
    name: "--ok",
    hex: "#2f6b4f",
    use: "reserved status (offer) · never a series",
  },
] as const;

const SURFACES = [
  { name: "--paper", hex: "#e9e9e3", use: "page ground" },
  { name: "--plane", hex: "#f5f5f0", use: "raised surface" },
  { name: "--rule", hex: "#c9cac1", use: "hairline" },
  { name: "--rule-2", hex: "#b4b6ac", use: "emphasised hairline" },
] as const;

const SPACING = [
  ["1", "4px"],
  ["2", "8px"],
  ["3", "12px"],
  ["4", "16px"],
  ["6", "24px"],
  ["8", "32px"],
  ["12", "48px"],
] as const;

const TYPE = [
  { cls: "text-reading", spec: "16.5 / 1.65", use: "longform prose" },
  { cls: "text-body", spec: "15 / 1.55", use: "default" },
  { cls: "text-ui", spec: "13 / 1.4", use: "table cells, labels" },
  { cls: "text-micro", spec: "11.5 / 1.3", use: "chips, ticks, captions" },
] as const;

function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

function Section({
  title,
  lede,
  children,
}: {
  title: string;
  lede?: string;
  children: React.ReactNode;
}) {
  const id = slug(title.split("—")[0]);
  return (
    <section id={id} className="scroll-mt-6 border-t border-rule pt-5">
      <h2 className="text-[17px]">{title}</h2>
      {lede ? (
        <p className="mt-1.5 max-w-prose text-body text-ink-2">{lede}</p>
      ) : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Swatch({
  name,
  hex,
  use,
  showContrast = true,
}: {
  name: string;
  hex: string;
  use: string;
  showContrast?: boolean;
}) {
  const ratio = contrast(hex, PAPER);
  const v = verdict(ratio);
  return (
    <div className="flex items-start gap-3">
      <span
        aria-hidden
        className="mt-0.5 size-9 shrink-0 rounded-sm ring-1 ring-rule-2"
        style={{ background: hex }}
      />
      <div className="min-w-0">
        <p className="font-mono text-ui text-ink">{name}</p>
        <p className="font-mono text-micro text-ink-2">{hex}</p>
        <p className="mt-0.5 text-micro text-ink-2">{use}</p>
        {showContrast ? (
          <p className="nums mt-0.5 text-micro text-ink-2">
            {ratio.toFixed(2)}:1 on paper ·{" "}
            <span className={v === "fails" ? "font-medium text-cap" : ""}>{v}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default async function SystemPage() {
  const meta = await getMeta();
  const platforms = Object.entries(meta.by_platform)
    .map(([platform, n]) => ({ platform, n }))
    .sort((a, b) => b.n - a.n);
  const top2 = platforms.slice(0, 2).reduce((s, p) => s + p.n, 0);

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <header className="mb-8 max-w-prose">
        <h1 className="text-[24px]">Design system</h1>
        <p className="mt-2 text-reading text-ink-2">
          Every token, spacing step, type role and chip variant on one page.
          This exists so colour and spacing drift is something you can see
          rather than something you discover six components later. It is not a
          scratch page — it ships.
        </p>
      </header>

      <div className="flex flex-col gap-8">
        <Section
          title="Ink — two text steps"
          lede="The paper ground is too light to carry a third grey text step: reaching 4.5:1 would put --ink-3 within a hair of --ink-2 and collapse the scale anyway. So --ink-3 is a non-text token, and any text use of it is a review failure."
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {INK.map((t) => (
              <Swatch key={t.name} {...t} />
            ))}
          </div>
        </Section>

        <Section
          title="Hues — two categorical, one reserved"
          lede="Validated, not chosen: --leg + --cap pass every check at CVD ΔE 27.0 under protanopia. Adding a green third hue fails — it reads grey at chroma 0.078 and lands ΔE 4.3–6.8 against --cap. Green-against-orange is not separable for red-green colourblind readers at any chroma, so --ok stays a reserved status colour and never becomes a chart series."
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {HUES.map((t) => (
              <Swatch key={t.name} {...t} />
            ))}
          </div>
        </Section>

        <Section title="Surfaces and rules">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SURFACES.map((t) => (
              <Swatch key={t.name} {...t} showContrast={false} />
            ))}
          </div>
        </Section>

        <Section
          title="Spacing — 4px base, snapped"
          lede="Every value in the app is one of these steps. No arbitrary spacing — p-[13px] is a review failure, and a lint rule enforces it."
        >
          <div className="flex flex-col gap-2">
            {SPACING.map(([step, px]) => (
              <div key={step} className="flex items-center gap-3">
                <span className="nums w-20 shrink-0 font-mono text-micro text-ink-2">
                  {step} · {px}
                </span>
                <span
                  aria-hidden
                  className="h-4 rounded-xs bg-leg-wash ring-1 ring-leg/30"
                  style={{ width: px }}
                />
              </div>
            ))}
          </div>
          <div className="mt-5 text-ui text-ink-2">
            <p>
              <span className="font-mono text-ink">w-rail</span> 206px ·{" "}
              <span className="font-mono text-ink">w-panel</span> 520px ·{" "}
              <span className="font-mono text-ink">max-w-prose</span> 68ch ·{" "}
              <span className="font-mono text-ink">max-w-jd</span> 64ch
            </p>
            <p className="mt-1 text-micro">
              The only four non-scale dimensions in the system.
            </p>
          </div>
        </Section>

        <Section
          title="Type — four roles"
          lede="Serif on h1–h4 and nowhere else."
        >
          <div className="flex flex-col gap-4">
            {TYPE.map((t) => (
              <div key={t.cls} className="border-t border-rule pt-3">
                <p className="mb-1 font-mono text-micro text-ink-2">
                  {t.cls} · {t.spec} · {t.use}
                </p>
                <p className={`${t.cls} max-w-prose text-ink`}>
                  Twelve of eighteen gaps are things you already do at the level
                  the market requires.
                </p>
              </div>
            ))}
            <div className="border-t border-rule pt-3">
              <p className="mb-1 font-mono text-micro text-ink-2">
                font-serif · headings only
              </p>
              <p className="font-serif text-[22px] font-semibold text-ink">
                Your problem is visibility, not skill
              </p>
            </div>
            <div className="border-t border-rule pt-3">
              <p className="mb-1 font-mono text-micro text-ink-2">
                .nums · tabular-nums, mandatory in any ranked column
              </p>
              <div className="flex flex-wrap gap-6 text-ui">
                <span className="nums">
                  98 · 91 · 88 · 11 · 100
                  <span className="ml-2 text-micro text-ink-2">aligned</span>
                </span>
                <span>
                  98 · 91 · 88 · 11 · 100
                  <span className="ml-2 text-micro text-ink-2">jitters</span>
                </span>
              </div>
            </div>
          </div>
        </Section>

        <Section
          title="Status — nine, one source of truth"
          lede="Driven from STATUSES in src/lib/statuses.ts, which also drives the picker, the pipeline grouping and the sort order. reach-out is deliberately the loudest chip in the table, because referrals are 30–50% of US hires against roughly 1% for cold applications."
        >
          <Row>
            <span className={statusChip({ status: "none" })}>untouched</span>
            {STATUSES.map((s) => (
              <span
                key={s.v}
                className={statusChip({ status: s.v })}
                title={
                  s.open
                    ? "stays visible under “hide actioned”"
                    : "hidden by “hide actioned”"
                }
              >
                {s.label}
              </span>
            ))}
          </Row>
        </Section>

        <Section title="Priority, friction, live">
          <div className="flex flex-col gap-4">
            <Row>
              {([1, 2, 3, 4, 5] as const).map((p) => (
                <span key={p} className={priorityChip({ pri: p })}>
                  {p}
                </span>
              ))}
              <span className="text-micro text-ink-2">
                priority 1–5 · 80 / 303 / 282 / 129 / 66 rows
              </span>
            </Row>
            <Row>
              {(["low", "medium", "high"] as const).map((f) => (
                <span key={f} className={frictionTag({ fric: f })}>
                  {f} friction
                </span>
              ))}
              <span className="text-micro text-ink-2">
                Ashby / Greenhouse / Lever versus Workday
              </span>
            </Row>
            <Row>
              {(["live", "closed", "unverified"] as const).map((l) => (
                <span key={l} className={liveTag({ live: l })}>
                  {l}
                </span>
              ))}
            </Row>
          </div>
        </Section>

        <Section
          title="Charts"
          lede="Anything with a scale goes through ChartContainer. Anything that is a diagram is hand-built inside the same Figure frame — same caption, same padding, same tooltip — so the reader cannot tell which is which."
        >
          <Figure
            claim={`${meta.n_jobs} roles came from ${platforms.length} sources, and ${Math.round((top2 / meta.n_jobs) * 100)}% of them from two.`}
            caption="Roles by platform"
            note="Single series, so no legend: the caption names it. One hue, because this is magnitude and not identity — cycling nine categorical colours here would imply the platforms are a palette."
          >
            <PlatformBars data={platforms} />
          </Figure>
        </Section>
      </div>
    </div>
  );
}
