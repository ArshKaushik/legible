import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Pins the four heading-order fixes 15f's axe sweep found: `scatter-
 * table.tsx`'s score key (was `h4` under Diagnosis's `h2`, skipping `h3`),
 * `freq-chart.tsx`'s group headings (was `h4` directly under Market's `h1`,
 * skipping both `h2` and `h3`), and the missing `h2` wrappers on Plan and
 * Corpus before their own source-authored `h3` prose (`calendar.html`'s
 * month recaps, `corpus-map.html`'s "How they relate").
 *
 * A plain source-text assertion rather than a rendered DOM check: these are
 * server components reading `server-only` data, which a jsdom render can't
 * exercise directly. Grepping for the literal tag is enough to catch a
 * regression back to the wrong level.
 */

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("heading levels stay one below their container", () => {
  it("scatter-table's score-key headings are h3, not h4", () => {
    const src = read("src/components/skill-analysis/scatter-table.tsx");
    expect(src).toContain("<h3");
    expect(src).not.toMatch(/<h4[^>]*>\{title/);
  });

  it("freq-chart's group headings are h3, not h4", () => {
    const src = read("src/components/skill-analysis/freq-chart.tsx");
    expect(src).toMatch(/<h3[^>]*>\{group\}<\/h3>/);
  });

  it("the Market page has its own h2 before FreqChart", () => {
    const src = read("src/app/skill-analysis/market/page.tsx");
    expect(src).toMatch(/<h2[^>]*>Demand by capability<\/h2>\s*<FreqChart/);
  });

  it("the Plan page has its own h2 before the calendar prose", () => {
    const src = read("src/app/skill-analysis/plan/page.tsx");
    expect(src).toMatch(/<h2[^>]*>What each month actually requires<\/h2>\s*<Prose html=\{calendar\}/);
  });

  it("the Corpus page has its own h2 before the corpus-map prose", () => {
    const src = read("src/app/skill-analysis/corpus/page.tsx");
    expect(src).toMatch(
      /<h2[^>]*>How the corpus was categorized<\/h2>\s*<Prose html=\{corpusMap\}/
    );
  });
});
