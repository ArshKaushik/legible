import type { Metadata } from "next";
import { SkillAnalysisNav } from "@/components/skill-analysis/skill-analysis-nav";
import { readMinutes } from "@/lib/skill-analysis";
import { SKILL_ANALYSIS_VIEWS, type ViewBadge } from "@/lib/skill-analysis-nav";
import {
  assertSkillAnalysisIntegrity,
  getElicitation,
  getMoves,
  getProse,
  getSkillAnalysis,
} from "@/server/skill-analysis";

export const metadata: Metadata = {
  title: { default: "Skill Analysis", template: "%s · Skill Analysis · Legible" },
};

/**
 * Computed here, in a server component, because a read-time needs every
 * prose fragment the view renders and a count needs the harvest — the nav
 * itself is a client component only so it can read `pathname` for the
 * active state.
 *
 * `mins` takes precedence over a count, which is why 8 of 13 views show a
 * read-time and only 5 show a number. That is the prototype's own rule
 * (`dashboard.html:4475–4476`), not a preference.
 */
async function badgeFor(view: (typeof SKILL_ANALYSIS_VIEWS)[number]): Promise<ViewBadge | undefined> {
  if (view.fromElicitation) {
    const record = await getElicitation();
    // Every piece of the record, INCLUDING each block's own heading. The
    // prototype counts words over the whole undivided blob, so anything the
    // parse hoisted into a field still has to be counted back in; leaving
    // the 13 block headings out lost 113 of 3104 words. Both still round to
    // 14 minutes, so the badge was never wrong — but a different content mix
    // would have made it a minute off with nothing to notice it, and this
    // way the total reproduces the source's own count exactly (measured).
    const html = [
      record.preamble,
      ...record.sections.flatMap((s) => [
        s.heading,
        s.lead,
        ...s.blocks.flatMap((b) => [b.headingHtml, b.html]),
      ]),
    ];
    return { kind: "mins", value: readMinutes(...html) };
  }
  // `readTime`, NOT `prose`: `cuts` renders `killlist` and `moves` renders
  // `artifacts`, but neither declares a read-time in the source, so both
  // show a count instead. Reading `prose` here put "1 min" beside Cuts
  // where the prototype shows "9".
  if (view.readTime?.length) {
    const fragments = await Promise.all(view.readTime.map((name) => getProse(name)));
    return { kind: "mins", value: readMinutes(...fragments) };
  }
  if (view.count) {
    const value =
      view.count === "moves"
        ? (await getMoves()).length
        : (await getSkillAnalysis())[view.count as "queue"].length;
    return { kind: "count", value };
  }
  return undefined;
}

export default async function SkillAnalysisLayout({ children }: LayoutProps<"/skill-analysis">) {
  await assertSkillAnalysisIntegrity();

  const entries = await Promise.all(
    SKILL_ANALYSIS_VIEWS.map(async (view) => [view.slug, await badgeFor(view)] as const)
  );
  const badges = Object.fromEntries(entries);

  // Tabs across the top, like /social (2026-11-26): the group itself is
  // picked in the main sidebar, so a second sidebar would repeat it.
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="px-5 md:px-8">
        <SkillAnalysisNav badges={badges} />
      </div>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
