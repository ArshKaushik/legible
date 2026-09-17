import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { axisSplit } from "@/lib/skill-analysis-figures";
import type { SkillAnalysis } from "@/lib/skill-analysis";

/**
 * Pins the fact bug #168's fix depends on: `type-a.html`/`type-b.html`'s row
 * counts must keep matching the live capability/legibility split, since the
 * page titles them "Type A — capability-bound" / "Type B — legibility-bound"
 * on the strength of that agreement (`dashboard.html:36-37`, cited in
 * `gaps/page.tsx`). If the harvest is ever re-scored with a different split,
 * this is what would notice before the titles quietly stop matching the
 * tables underneath them.
 */

const contentDir = join(process.cwd(), "database/content/skill-analysis");
const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(process.cwd(), "database/harvest/skill-analysis.json"), "utf8")
);

function dataRowCount(file: string): number {
  const html = readFileSync(join(contentDir, file), "utf8");
  // One <tr> is the header row; the rest are data.
  return (html.match(/<tr>/g)?.length ?? 0) - 1;
}

describe("Diagnosis view's Type A/B headings agree with the live axis split", () => {
  it("type-a.html has one row per capability-bound gap", () => {
    const split = axisSplit(harvest.pareto);
    expect(dataRowCount("type-a.html")).toBe(split.capability);
  });

  it("type-b.html has one row per legibility-bound gap", () => {
    const split = axisSplit(harvest.pareto);
    expect(dataRowCount("type-b.html")).toBe(split.legibility);
  });

  it("together they cover every ranked gap", () => {
    expect(dataRowCount("type-a.html") + dataRowCount("type-b.html")).toBe(harvest.pareto.length);
  });

  it("type-c.html still opens with the orphaned joiner the port left untouched", () => {
    // Confirms the extraction stayed byte-faithful — this fragment's missing
    // opening clause is a defect in the source document, not something 15a
    // introduced, and it is deliberately NOT rewritten here.
    const html = readFileSync(join(contentDir, "type-c.html"), "utf8");
    expect(html.startsWith("<p>, and unmovable by either axis</p>")).toBe(true);
  });
});
