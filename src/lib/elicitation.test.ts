import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { anchoredBlocks, elicitationStats, slugify } from "./elicitation";
import type { Elicitation } from "./skill-analysis";

const record: Elicitation = JSON.parse(
  readFileSync(join(process.cwd(), "database/content/skill-analysis/elicitation.json"), "utf8")
);

describe("slugify", () => {
  it("turns a question id into a usable anchor", () => {
    expect(slugify("Q1b / Q2b")).toBe("q1b-q2b");
    expect(slugify("Q1 revisited")).toBe("q1-revisited");
  });

  it("strips leading and trailing separators rather than leaving them", () => {
    expect(slugify("— Q3 —")).toBe("q3");
  });

  it("caps length so a full sentence heading cannot become the anchor", () => {
    expect(slugify("The answer that actually matters landed under the wrong question").length)
      .toBeLessThanOrEqual(60);
  });

  it("returns an empty string for input with nothing anchorable", () => {
    expect(slugify("———")).toBe("");
  });
});

describe("anchoredBlocks", () => {
  const blocks = anchoredBlocks(record);

  it("flattens every block in document order", () => {
    expect(blocks).toHaveLength(13);
    expect(blocks[0].questionId).toBe("Q1");
    expect(blocks[blocks.length - 1].questionId).toBe("Q6 revisited");
  });

  it("numbers blocks across the whole record, not within each section", () => {
    expect(blocks.map((b) => b.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  });

  it("carries each block's section heading", () => {
    expect(blocks[0].section).toBe("Batch 1");
    expect(blocks[9].section).toBe("The questions I asked closed");
    expect(blocks[11].section).toBe("Q1 and Q6 reopened and re-answered");
  });

  it("gives every block a unique anchor", () => {
    const anchors = blocks.map((b) => b.anchor);
    expect(new Set(anchors).size).toBe(anchors.length);
    expect(anchors.every((a) => a.length > 0)).toBe(true);
  });

  it("anchors on the question id where there is one", () => {
    expect(blocks[0].anchor).toBe("q1");
    expect(blocks[2].anchor).toBe("q1b-q2b");
  });

  it("falls back to the heading for the three narrative blocks", () => {
    // These have no questionId and are not malformed — they are prose and a
    // table the document interleaves between questions.
    const narrative = blocks.filter((b) => b.questionId == null);
    expect(narrative).toHaveLength(3);
    expect(narrative.map((b) => b.anchor)).toEqual([
      // Truncated at the 60-character cap, which is why it stops mid-word.
      "the-answer-that-actually-matters-landed-under-the-wrong-ques",
      "scores-set-by-this-pass",
      "one-observation-logged-with-a-caveat",
    ]);
  });

  it("suffixes a colliding anchor instead of letting one block shadow another", () => {
    const collide: Elicitation = {
      preamble: "",
      sections: [
        {
          heading: "Batch 1",
          lead: "",
          blocks: [
            { ...record.sections[0].blocks[0], questionId: "Q9" },
            { ...record.sections[0].blocks[1], questionId: "Q9" },
            { ...record.sections[0].blocks[1], questionId: "Q9" },
          ],
        },
      ],
    };
    expect(anchoredBlocks(collide).map((b) => b.anchor)).toEqual(["q9", "q9-2", "q9-3"]);
  });

  it("still produces an anchor when a block has neither an id nor a slugifiable heading", () => {
    const odd: Elicitation = {
      preamble: "",
      sections: [
        {
          heading: "x",
          lead: "",
          blocks: [{ ...record.sections[0].blocks[0], questionId: null, heading: "———" }],
        },
      ],
    };
    expect(anchoredBlocks(odd)[0].anchor).toBe("block-1");
  });
});

describe("elicitationStats", () => {
  it("reports the measured raggedness of the real record", () => {
    // The numbers the phase spec had to be corrected to: the first draft
    // assumed every block carried a capability, a demand percentage and a
    // score badge.
    expect(elicitationStats(record)).toEqual({
      sections: 3,
      blocks: 13,
      withQuestionId: 10,
      withCapability: 2,
      withScore: 8,
      withVerbatimAnswer: 4,
    });
  });

  it("confirms the metadata really is the exception, not the rule", () => {
    const s = elicitationStats(record);
    expect(s.withCapability).toBeLessThan(s.blocks / 2);
    expect(s.withVerbatimAnswer).toBeLessThan(s.blocks / 2);
  });
});

describe("the record's own invariants", () => {
  it("has exactly two blocks whose heading markup differs from its plain text", () => {
    // `headingHtml` must be rendered where the heading is shown, or those two
    // lose a `<strong>` the plain form drops.
    const differ = anchoredBlocks(record).filter((b) => b.headingHtml !== b.heading);
    expect(differ).toHaveLength(2);
    expect(differ.every((b) => b.headingHtml.includes("<strong>"))).toBe(true);
  });

  it("gives every block non-empty body html", () => {
    expect(anchoredBlocks(record).every((b) => b.html.trim().length > 0)).toBe(true);
  });

  it("only ever carries capability, demand and self-score together", () => {
    // All three or none — so a card can branch on one of them.
    for (const b of anchoredBlocks(record)) {
      const present = [b.capability, b.demandPct, b.selfScore].filter((v) => v != null).length;
      expect([0, 3]).toContain(present);
    }
  });
});
