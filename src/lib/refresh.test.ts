import { describe, expect, it } from "vitest";
import { ageLabel, daysBetween, progressLine, summaryLine } from "./refresh";

describe("daysBetween", () => {
  it("counts whole days across a month boundary", () => {
    expect(daysBetween("2026-09-15", "2026-11-25")).toBe(71);
  });
  it("is zero on the same day, whatever the time part", () => {
    expect(daysBetween("2026-11-25", "2026-11-25T23:59:00Z")).toBe(0);
  });
  it("never goes negative when the harvest date is ahead of today", () => {
    expect(daysBetween("2026-11-26", "2026-11-25")).toBe(0);
  });
});

describe("ageLabel", () => {
  it("names today and yesterday, then counts", () => {
    expect(ageLabel(0)).toBe("today");
    expect(ageLabel(1)).toBe("yesterday");
    expect(ageLabel(71)).toBe("71 days ago");
  });
});

describe("summaryLine", () => {
  it("lists only what changed", () => {
    expect(summaryLine({ total: 800, added: 42, gone: 0, trackedClosed: 0 })).toBe("+42 new");
  });
  it("pluralises tracked jobs", () => {
    expect(summaryLine({ total: 800, added: 3, gone: 5, trackedClosed: 1 })).toBe(
      "+3 new · 5 gone · 1 tracked job closed"
    );
    expect(summaryLine({ total: 800, added: 0, gone: 0, trackedClosed: 2 })).toBe(
      "2 tracked jobs closed"
    );
  });
  it("says so when nothing changed", () => {
    expect(summaryLine({ total: 800, added: 0, gone: 0, trackedClosed: 0 })).toBe("No changes");
  });
});

describe("progressLine", () => {
  const base = {
    state: "running" as const,
    step: 3,
    steps: 7,
    stepLabel: "Scraping job boards",
    detail: "",
    startedAt: "2026-11-25T00:00:00Z",
  };
  it("adds a thousands-separated count when the step reports one", () => {
    expect(progressLine({ ...base, done: 600, of: 1142 })).toBe(
      "Scraping job boards · 600 / 1,142"
    );
  });
  it("shows the label alone when there is no count", () => {
    expect(progressLine({ ...base, done: null, of: null })).toBe("Scraping job boards");
  });
});
