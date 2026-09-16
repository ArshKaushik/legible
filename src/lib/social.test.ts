import { describe, expect, it } from "vitest";
import { mergeIdeas, type Idea, type MyIdea } from "./social";

const HARVEST: Idea[] = [
  {
    id: "a1",
    pillar: "A",
    mins: 15,
    repeat: false,
    platform: ["linkedin", "x"],
    title: "Harvest idea",
    source: "The harvest",
    closes: "",
    why: "Because.",
    companies: [],
    li: "draft",
    x: "draft",
    chars_li: 5,
    chars_x: 5,
  },
];

describe("mergeIdeas", () => {
  it("appends myIdeas after the harvest, in order, not map iteration order", () => {
    const myIdeas: Record<string, MyIdea> = {
      // Deliberately out of key order — `order` decides the result, not
      // object-key iteration, since a map has no inherent ordering.
      "mine-b": { title: "Second", createdAt: "2026-01-02T00:00:00Z", order: 2 },
      "mine-a": { title: "First", createdAt: "2026-01-01T00:00:00Z", order: 1 },
    };
    const merged = mergeIdeas(HARVEST, myIdeas);
    expect(merged.map((i) => i.id)).toEqual(["a1", "mine-a", "mine-b"]);
    expect(merged[1].title).toBe("First");
  });

  it("gives every merged idea the same render-time constants the prototype hardcoded", () => {
    const myIdeas: Record<string, MyIdea> = {
      "mine-a": { title: "Mine", createdAt: "2026-01-01T00:00:00Z", order: 1 },
    };
    const [, mine] = mergeIdeas(HARVEST, myIdeas);
    expect(mine).toMatchObject({
      pillar: "A",
      mins: 20,
      repeat: false,
      platform: ["linkedin", "x"],
      source: "You",
      companies: [],
      mine: true,
    });
  });

  it("a blank why/li stays blank, not the prototype's boilerplate string (bug #118)", () => {
    const myIdeas: Record<string, MyIdea> = {
      "mine-a": { title: "Mine", createdAt: "2026-01-01T00:00:00Z", order: 1 },
    };
    const [, mine] = mergeIdeas(HARVEST, myIdeas);
    expect(mine.why).toBe("");
    expect(mine.li).toBe("");
    expect(mine.x).toBe("");
  });

  it("harvest ideas are untouched and never carry `mine`", () => {
    const [harvestIdea] = mergeIdeas(HARVEST, {});
    expect(harvestIdea).toEqual(HARVEST[0]);
    expect(harvestIdea.mine).toBeUndefined();
  });
});
