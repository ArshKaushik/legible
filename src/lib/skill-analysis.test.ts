import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readMinutes, type Elicitation, type MovedScore, type SkillAnalysis } from "./skill-analysis";

/**
 * Reads the real committed extraction, the same way `filters.test.ts` and
 * `search-index.test.ts` read the real harvest. `@/server/skill-analysis`
 * is deliberately NOT imported: it carries `import "server-only"`, which
 * throws under vitest — which is also why `readMinutes` lives in this
 * module rather than that one.
 *
 * These assertions are the committed record of what the source document
 * actually contains. A re-extraction that changes any of them is either a
 * changed prototype or a broken parser, and both should fail here rather
 * than surface as a wrong number in a view.
 */
const ROOT = process.cwd();
const harvest: SkillAnalysis = JSON.parse(
  readFileSync(join(ROOT, "database/harvest/skill-analysis.json"), "utf8")
);
const content = (name: string) =>
  readFileSync(join(ROOT, "database/content/skill-analysis", name), "utf8");
const elicitation: Elicitation = JSON.parse(content("elicitation.json"));

describe("readMinutes", () => {
  it("is words over 220, rounded", () => {
    expect(readMinutes(Array.from({ length: 220 }, () => "word").join(" "))).toBe(1);
    expect(readMinutes(Array.from({ length: 660 }, () => "word").join(" "))).toBe(3);
  });

  it("floors at 1 minute, never 0", () => {
    expect(readMinutes("three short words")).toBe(1);
    expect(readMinutes("")).toBe(1);
  });

  it("counts words, not tags or whitespace", () => {
    const plain = Array.from({ length: 440 }, () => "word").join(" ");
    const wrapped = Array.from({ length: 440 }, () => "<p><strong>word</strong></p>").join("\n\n");
    expect(readMinutes(wrapped)).toBe(readMinutes(plain));
  });

  it("sums its arguments, so a view's fragments read as one document", () => {
    const half = Array.from({ length: 220 }, () => "word").join(" ");
    expect(readMinutes(half, half)).toBe(2);
  });

  it("reproduces the prototype's own nine figures", () => {
    // Measured from `dashboard.html`'s own `readMins` over the same fields.
    // Findings is 3, not the prototype's 2, since the dated note on finding 5
    // (2026-12-01, from arsh-context-2.md).
    expect(readMinutes(content("findings.html"))).toBe(3);
    expect(
      readMinutes(
        content("gap-method.html"),
        content("pareto-verdict.html"),
        content("type-a.html"),
        content("type-b.html"),
        content("type-c.html")
      )
    ).toBe(3);
    expect(readMinutes(content("channels-prose.html"), content("lane.html"))).toBe(6);
    expect(readMinutes(content("calendar.html"))).toBe(2);
    expect(readMinutes(content("corpus-map.html"))).toBe(2);
    expect(readMinutes(content("killlist.html"))).toBe(1);
  });
});

describe("the extracted harvest", () => {
  it("carries every DATA array at its measured length", () => {
    expect(harvest.scatter).toHaveLength(35);
    expect(harvest.pareto).toHaveLength(18);
    expect(harvest.queue).toHaveLength(6);
    expect(harvest.freq).toHaveLength(34);
    expect(harvest.clusters).toHaveLength(6);
    expect(harvest.jds).toHaveLength(49);
    expect(harvest.channels).toHaveLength(5);
    expect(harvest.months).toHaveLength(6);
    expect(harvest.kills).toHaveLength(9);
  });

  it("normalises every month to the only key ChecksSchema accepts", () => {
    expect(harvest.months.map((m) => m.key)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
    // The display label is the ABBREVIATED month — the exact form the plan
    // names as the one that must never reach `state.json`.
    expect(harvest.months[0].m).toBe("Sep 2026");
    for (const month of harvest.months) {
      expect(month.key).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/);
    }
  });

  it("carries the quadrant threshold rather than leaving views to guess it", () => {
    expect(harvest.meta.thresh).toBe(2.5);
  });

  it("precomputes scatter jitter that can never cross a quadrant boundary", () => {
    for (const p of harvest.scatter) {
      // < 0.5 is the property that matters: the threshold sits on a .5, so
      // anything under half a unit keeps a point inside its own cell.
      expect(Math.abs(p.x - p.cap)).toBeLessThan(0.5);
      expect(Math.abs(p.y - p.leg)).toBeLessThan(0.5);
      expect(Math.round(p.x)).toBe(p.cap);
      expect(Math.round(p.y)).toBe(p.leg);
    }
  });

  it("gives colliding points distinct coordinates and leaves lone points exact", () => {
    const cells = new Map<string, typeof harvest.scatter>();
    for (const p of harvest.scatter) {
      const key = `${p.cap},${p.leg}`;
      cells.set(key, [...(cells.get(key) ?? []), p]);
    }
    const shared = [...cells.values()].filter((v) => v.length > 1);
    expect(shared.length).toBeGreaterThan(0); // 35 points on a 5x5 grid must collide

    for (const group of shared) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const d = Math.hypot(group[i].x - group[j].x, group[i].y - group[j].y);
          expect(d).toBeGreaterThan(0.05);
        }
      }
    }
    for (const [, group] of cells) {
      if (group.length === 1) {
        expect(group[0].x).toBe(group[0].cap);
        expect(group[0].y).toBe(group[0].leg);
      }
    }
  });

  it("does not change which quadrant any capability sits in", () => {
    const t = harvest.meta.thresh;
    const count = (pick: (p: { a: number; b: number }) => boolean, jittered: boolean) =>
      harvest.scatter.filter((p) =>
        pick(jittered ? { a: p.x, b: p.y } : { a: p.cap, b: p.leg })
      ).length;
    for (const pick of [
      (p: { a: number; b: number }) => p.a >= t && p.b >= t,
      (p: { a: number; b: number }) => p.a >= t && p.b < t,
      (p: { a: number; b: number }) => p.a < t && p.b >= t,
      (p: { a: number; b: number }) => p.a < t && p.b < t,
    ]) {
      expect(count(pick, true)).toBe(count(pick, false));
    }
  });

  it("agrees with itself on gap counts and shares", () => {
    const withAxis = harvest.scatter.filter((p) => p.axis !== "none");
    expect(withAxis).toHaveLength(harvest.pareto.length);
    expect(harvest.meta.legibility_share + harvest.meta.capability_share).toBe(100);
    expect(harvest.meta.pareto_boundary_index).toBeLessThan(harvest.pareto.length);
  });

  it("uses the same move ids the queue and the move cards both key on", () => {
    const moves: { id: string }[] = JSON.parse(content("moves.json"));
    expect(moves.map((m) => m.id).sort()).toEqual(harvest.queue.map((q) => q.id).sort());
    // `state.moves` keys on these, and `MovesSchema` only accepts `M<digits>`.
    for (const move of moves) expect(move.id).toMatch(/^M\d+$/);
  });
});

describe("the parsed elicitation record", () => {
  const blocks = elicitation.sections.flatMap((s) => s.blocks);

  it("has the structure the source actually has, not the uniform one the spec assumed", () => {
    expect(elicitation.sections).toHaveLength(3);
    expect(blocks).toHaveLength(13);
    // Only one of the three sections is a numbered batch — which is why
    // there is no `batch` field anywhere in this record.
    expect(elicitation.sections.map((s) => s.heading)).toEqual([
      "Batch 1",
      "The questions I asked closed",
      "Q1 and Q6 reopened and re-answered",
    ]);
  });

  it("populates optional fields only where the source states them", () => {
    expect(blocks.filter((b) => b.questionId).length).toBe(10);
    expect(blocks.filter((b) => b.capability).length).toBe(2);
    expect(blocks.filter((b) => b.score).length).toBe(8);
    expect(blocks.filter((b) => b.hasVerbatimAnswer).length).toBe(4);
    // The three narrative blocks carry no question id at all, and that is
    // the source being irregular, not the parser giving up.
    expect(blocks.filter((b) => !b.questionId).map((b) => b.heading)).toEqual([
      "The answer that actually matters landed under the wrong question",
      "Scores set by this pass",
      "One observation logged with a caveat",
    ]);
  });

  it("parses demand and self-score together, never one without the other", () => {
    for (const block of blocks) {
      if (block.capability) {
        expect(block.demandPct).not.toBeNull();
        expect(block.selfScore).not.toBeNull();
      }
    }
    const scored = blocks.filter((b) => b.capability);
    expect(scored.map((b) => [b.capability, b.demandPct, b.selfScore])).toEqual([
      ["Visual & UI craft", 71, 3],
      ["Designing AI-facing surfaces", 37, 1],
    ]);
  });

  it("keeps heading markup that the plain-text form drops", () => {
    const emphasised = blocks.filter((b) => b.headingHtml !== b.heading);
    expect(emphasised).toHaveLength(2);
    expect(emphasised[0].headingHtml).toContain("<strong>");
    expect(emphasised[0].heading).not.toContain("<strong>");
    // The stripped form still reads correctly — it is not missing words.
    expect(emphasised[0].heading).toBe("Q1 revisited — Visual craft: 2 → 3");
  });

  it("gives every block a heading and a body, with no empty shells", () => {
    for (const block of blocks) {
      expect(block.heading.length).toBeGreaterThan(0);
      expect(block.headingHtml.length).toBeGreaterThan(0);
      expect(block.html.length).toBeGreaterThan(0);
    }
  });

  it("reassembles to the source document, losing nothing", () => {
    // The same invariant the extraction script asserts at write time. Kept
    // here too because this is the file the app actually reads: a hand-edit
    // to the committed JSON would pass the script and fail here.
    const squash = (s: string) => s.replace(/\s+/g, " ").trim();
    let rebuilt = elicitation.preamble;
    for (const section of elicitation.sections) {
      rebuilt += `<h3>${section.heading}</h3>${section.lead}`;
      for (const block of section.blocks) {
        rebuilt += `<h4>${block.headingHtml}</h4>${block.html}`;
      }
    }
    // 21971 since the 2026-11-26 unslop pass fixed "capability in this job
    // ads is asking for" (bug #252), one character shorter.
    expect(squash(rebuilt)).toHaveLength(21971);
  });
});

describe("figMoved's rescued rows", () => {
  const moved: MovedScore[] = JSON.parse(content("moved-scores.json"));

  it("carries all four, with the one that went DOWN kept intact", () => {
    expect(moved).toHaveLength(4);
    expect(moved.filter((m) => m.now > m.was)).toHaveLength(3);
    const down = moved.filter((m) => m.now < m.was);
    expect(down).toHaveLength(1);
    // The MCP finding — the single most consequential score in the analysis,
    // and the one a hand-transcription would most easily flip.
    expect(down[0]).toEqual({
      capability: "MCP, your headline work",
      was: 4,
      now: 2,
      why: "you could not explain it",
    });
  });

  it("states a reason for every score it moves", () => {
    for (const row of moved) {
      expect(row.why.length).toBeGreaterThan(0);
      expect(row.was).toBeGreaterThanOrEqual(0);
      expect(row.now).toBeGreaterThanOrEqual(0);
    }
  });
});
