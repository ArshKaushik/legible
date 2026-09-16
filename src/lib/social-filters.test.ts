import { describe, expect, it } from "vitest";
import type { Idea } from "./social";
import { buildIdeaFilterParsers, defaultIdeaFilters, ideaPasses, type IdeaFilters } from "./social-filters";

const idea = (o: Partial<Idea> & { id: string }): Idea => ({
  pillar: "A",
  mins: 20,
  repeat: false,
  platform: ["linkedin", "x"],
  title: "An idea",
  source: "Somewhere",
  closes: "",
  why: "Because.",
  companies: [],
  li: "The LinkedIn draft.",
  x: "The X draft.",
  chars_li: 20,
  chars_x: 12,
  ...o,
});

const PILLAR_KEYS = ["A", "B"];
const DEFAULTS: IdeaFilters = defaultIdeaFilters(buildIdeaFilterParsers(PILLAR_KEYS));
const noPosted = () => false;

describe("ideaPasses", () => {
  it("passes everything against the defaults", () => {
    expect(ideaPasses(idea({ id: "a1" }), DEFAULTS, noPosted)).toBe(true);
  });

  it("filters by pillar", () => {
    const i = idea({ id: "a1", pillar: "B" });
    expect(ideaPasses(i, { ...DEFAULTS, pillar: "A" }, noPosted)).toBe(false);
    expect(ideaPasses(i, { ...DEFAULTS, pillar: "B" }, noPosted)).toBe(true);
  });

  it("filters by platform membership, not equality", () => {
    const i = idea({ id: "a1", platform: ["linkedin"] });
    expect(ideaPasses(i, { ...DEFAULTS, plat: "x" }, noPosted)).toBe(false);
    expect(ideaPasses(i, { ...DEFAULTS, plat: "linkedin" }, noPosted)).toBe(true);
  });

  it("`under N minutes` excludes anything strictly longer, 0 means no cap", () => {
    const i = idea({ id: "a1", mins: 25 });
    expect(ideaPasses(i, { ...DEFAULTS, mins: 20 }, noPosted)).toBe(false);
    expect(ideaPasses(i, { ...DEFAULTS, mins: 25 }, noPosted)).toBe(true);
    expect(ideaPasses(i, { ...DEFAULTS, mins: 0 }, noPosted)).toBe(true);
  });

  it("repeatable-only excludes one-offs", () => {
    const i = idea({ id: "a1", repeat: false });
    expect(ideaPasses(i, { ...DEFAULTS, repeat: true }, noPosted)).toBe(false);
    expect(ideaPasses(idea({ id: "a2", repeat: true }), { ...DEFAULTS, repeat: true }, noPosted)).toBe(
      true
    );
  });

  it("hide-posted reads the live posted map, not a snapshot on the idea itself", () => {
    const i = idea({ id: "a1" });
    expect(ideaPasses(i, { ...DEFAULTS, hideDone: true }, () => true)).toBe(false);
    expect(ideaPasses(i, { ...DEFAULTS, hideDone: true }, () => false)).toBe(true);
  });

  it("free text searches title, why and the LinkedIn draft, case-insensitively", () => {
    const i = idea({ id: "a1", title: "Zebra", why: "", li: "" });
    expect(ideaPasses(i, { ...DEFAULTS, q: "zebra" }, noPosted)).toBe(true);
    expect(ideaPasses(i, { ...DEFAULTS, q: "giraffe" }, noPosted)).toBe(false);

    const viaWhy = idea({ id: "a2", title: "Untitled", why: "mentions zebra", li: "" });
    expect(ideaPasses(viaWhy, { ...DEFAULTS, q: "zebra" }, noPosted)).toBe(true);

    const viaLi = idea({ id: "a3", title: "Untitled", why: "", li: "the zebra post" });
    expect(ideaPasses(viaLi, { ...DEFAULTS, q: "zebra" }, noPosted)).toBe(true);
  });

  it("composes every filter as one AND-chain", () => {
    const i = idea({ id: "a1", pillar: "A", mins: 15, repeat: true });
    const filters: IdeaFilters = { ...DEFAULTS, pillar: "A", mins: 20, repeat: true };
    expect(ideaPasses(i, filters, noPosted)).toBe(true);
    expect(ideaPasses({ ...i, pillar: "B" }, filters, noPosted)).toBe(false);
  });
});

describe("buildIdeaFilterParsers", () => {
  it("rejects a pillar key the current harvest does not have, degrading to the default", () => {
    const parsers = buildIdeaFilterParsers(["A", "B"]);
    expect(parsers.pillar.parse("Z")).toBeNull();
    expect(parsers.pillar.parse("A")).toBe("A");
  });
});
