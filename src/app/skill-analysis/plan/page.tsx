import type { Metadata } from "next";
import { Pair } from "@/components/layout/spread";
import { MonthPlanRow } from "@/components/skill-analysis/month-plan-row";
import { PlanTimeline } from "@/components/skill-analysis/plan-timeline";
import { Prose } from "@/components/skill-analysis/prose";
import { currentMonth, now } from "@/lib/skill-analysis-dates";
import { assertSkillAnalysisIntegrity, getProse, getSkillAnalysis } from "@/server/skill-analysis";

export const metadata: Metadata = { title: "Calendar" };

/**
 * `viewPlan` (`dashboard.html:4213–4258`), labelled **Calendar** in the nav,
 * with `calendar` prose appended by the source's own `withProse` wrapper
 * (`:4446`).
 *
 * `currentMonth()` is the same three-branch fallback 15b's Now view uses —
 * exact match, else the first month at or after today, else the last — with
 * the clock injected through `now()` so the Server Component body stays pure
 * (the `react-hooks/purity` fix from 15b).
 */
export default async function SkillAnalysisPlanPage() {
  const [data, calendar] = await Promise.all([getSkillAnalysis(), getProse("calendar")]);
  await assertSkillAnalysisIntegrity();

  const cm = currentMonth(data.months, now());

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <div className="flex flex-col gap-6">
        <header className="max-w-prose">
          <h1 className="text-3xl font-medium">Month by month</h1>
          <p className="text-muted-foreground mt-2 text-base">
            The same six things, on a calendar. Nothing new is added here. Each month ends with
            something you either did or did not do. Missing one pushes everything after it.
          </p>
        </header>

        <PlanTimeline months={data.months} />

        {/* The month checkpoints beside the month-by-month recap (2026-11-25). */}
        <Pair>
          <section>
            {data.months.map((m, i) => (
              <MonthPlanRow
                key={m.key}
                month={m}
                isCurrent={i === cm.index}
                isFirst={i === 0}
              />
            ))}
          </section>

          {/* An explicit `h2` — 15f's axe sweep found `h1` jumping straight to
              `calendar.html`'s own `h3` month recaps with nothing between. */}
          <section>
          <h2 className="text-base font-medium">What each month actually requires</h2>
          <Prose html={calendar} />
          </section>
        </Pair>
      </div>
    </div>
  );
}
