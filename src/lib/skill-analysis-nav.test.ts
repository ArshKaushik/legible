import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SKILL_ANALYSIS_GROUPS, SKILL_ANALYSIS_VIEWS } from "./skill-analysis-nav";
import type { SkillAnalysis } from "./skill-analysis";

/**
 * The view table is a mapping between three things that live in different
 * places: thirteen route folders on disk, nine harvest arrays, and
 * twenty-one prose files. Every one of those links is silent when it breaks
 * — a `prose` entry naming a file that does not exist renders an empty
 * section, and a `count` naming a missing array renders `undefined`. So the
 * table gets checked against reality rather than trusted.
 */
const ROOT = process.cwd();
const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(ROOT, "database/harvest/skill-analysis.json"), "utf8")
);

describe("SKILL_ANALYSIS_VIEWS", () => {
  it("is the prototype's own thirteen views, in its own group order", () => {
    expect(SKILL_ANALYSIS_VIEWS).toHaveLength(13);
    expect(SKILL_ANALYSIS_VIEWS.map((v) => v.slug)).toEqual([
      "now",
      "queue",
      "moves",
      "findings",
      "gaps",
      "channels",
      "plan",
      "score",
      "elicit",
      "corpus",
      "market",
      "cuts",
      "method",
    ]);
    // Groups appear in order and never interleave.
    const order = SKILL_ANALYSIS_VIEWS.map((v) => SKILL_ANALYSIS_GROUPS.indexOf(v.group));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("keeps the three labels that deliberately differ from their slug", () => {
    const label = (slug: string) =>
      SKILL_ANALYSIS_VIEWS.find((v) => v.slug === slug)?.label;
    expect(label("gaps")).toBe("Diagnosis");
    expect(label("plan")).toBe("Calendar");
    expect(label("score")).toBe("Scorecard");
    expect(label("elicit")).toBe("Elicitation");
  });

  it("has unique slugs and labels", () => {
    expect(new Set(SKILL_ANALYSIS_VIEWS.map((v) => v.slug)).size).toBe(13);
    expect(new Set(SKILL_ANALYSIS_VIEWS.map((v) => v.label)).size).toBe(13);
  });

  it("has a real route folder behind every view", () => {
    for (const view of SKILL_ANALYSIS_VIEWS) {
      const page = join(ROOT, "src/app/skill-analysis", view.slug, "page.tsx");
      expect(existsSync(page), `${view.slug} has no page.tsx`).toBe(true);
    }
  });

  it("names only prose files that actually exist", () => {
    for (const view of SKILL_ANALYSIS_VIEWS) {
      for (const name of view.prose ?? []) {
        const file = join(ROOT, "database/content/skill-analysis", `${name}.html`);
        expect(existsSync(file), `${view.slug} names missing prose ${name}.html`).toBe(true);
      }
    }
  });

  it("names only harvest arrays that actually exist, or `moves`", () => {
    for (const view of SKILL_ANALYSIS_VIEWS) {
      if (!view.count) continue;
      if (view.count === "moves") continue;
      const value = harvest[view.count];
      expect(Array.isArray(value), `${view.slug} counts a non-array: ${view.count}`).toBe(true);
    }
  });

  it("claims every extracted prose file, so none is silently orphaned", () => {
    // `elicitation.json` is the one CONTENT field this port breaks into rows
    // rather than rendering whole, so it has no `.html` and is reached
    // through `fromElicitation` instead.
    const claimed = new Set(SKILL_ANALYSIS_VIEWS.flatMap((v) => v.prose ?? []));
    const onDisk = [
      "artifacts",
      "calendar",
      "caveat",
      "channels-prose",
      "corpus-2027",
      "corpus-evolution",
      "corpus-map",
      "corpus-patterns",
      "corrections",
      "findings",
      "gap-method",
      "killlist",
      "lane",
      "liability",
      "pareto-verdict",
      "scorecard-method",
      "scorecard-moved",
      "type-a",
      "type-b",
      "type-c",
      "unrealised",
    ];
    for (const name of onDisk) {
      expect(existsSync(join(ROOT, "database/content/skill-analysis", `${name}.html`))).toBe(true);
    }
    // All 21 must be rendered by some view. `artifacts` and `corrections`
    // reach theirs only through a direct `proseBlock()` call rather than the
    // VIEWS array's `withProse`, which is exactly how a first pass at this
    // table lost them.
    expect(onDisk.filter((n) => !claimed.has(n))).toEqual([]);
    expect(SKILL_ANALYSIS_VIEWS.find((v) => v.slug === "moves")?.prose).toEqual(["artifacts"]);
    expect(SKILL_ANALYSIS_VIEWS.find((v) => v.slug === "method")?.prose).toEqual(["corrections"]);
  });

  it("separates what a view renders from what the nav's read-time counts", () => {
    // The distinction is load-bearing: `cuts` renders `killlist` and `moves`
    // renders `artifacts`, but neither declares a read-time in the source,
    // so both show a count. Treating `prose` as the read-time list put
    // "1 min" beside Cuts where the prototype shows "9".
    const view = (slug: string) => SKILL_ANALYSIS_VIEWS.find((v) => v.slug === slug)!;
    expect(view("cuts").prose).toEqual(["killlist"]);
    expect(view("cuts").readTime).toBeUndefined();
    expect(view("moves").readTime).toBeUndefined();
    expect(view("method").readTime).toBeUndefined();

    // `readTime` is always a subset of what the view actually renders.
    for (const v of SKILL_ANALYSIS_VIEWS) {
      for (const name of v.readTime ?? []) {
        expect(v.prose ?? [], `${v.slug} times prose it does not render`).toContain(name);
      }
    }
  });

  it("puts a read-time on exactly the eight views the prototype does", () => {
    const timed = SKILL_ANALYSIS_VIEWS.filter((v) => v.readTime?.length || v.fromElicitation);
    expect(timed.map((v) => v.slug)).toEqual([
      "findings",
      "gaps",
      "channels",
      "plan",
      "score",
      "elicit",
      "corpus",
      "market",
    ]);
    // …a count on exactly three…
    const counted = SKILL_ANALYSIS_VIEWS.filter(
      (v) => v.count && !v.readTime?.length && !v.fromElicitation
    );
    expect(counted.map((v) => v.slug)).toEqual(["queue", "moves", "cuts"]);
    // …and nothing at all on the two that carry neither.
    const bare = SKILL_ANALYSIS_VIEWS.filter(
      (v) => !v.count && !v.readTime?.length && !v.fromElicitation
    );
    expect(bare.map((v) => v.slug)).toEqual(["now", "method"]);
  });

  it("gives `elicit` a flag rather than a prose file it cannot have", () => {
    const elicit = SKILL_ANALYSIS_VIEWS.find((v) => v.slug === "elicit")!;
    expect(elicit.fromElicitation).toBe(true);
    expect(elicit.prose).toBeUndefined();
    expect(
      existsSync(join(ROOT, "database/content/skill-analysis/elicitation.html"))
    ).toBe(false);
    expect(
      existsSync(join(ROOT, "database/content/skill-analysis/elicitation.json"))
    ).toBe(true);
  });

});
