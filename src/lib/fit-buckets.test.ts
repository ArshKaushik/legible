import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUCKET_MAX, BUCKET_SIZE, countExcluded, fitBuckets } from "./fit-buckets";

describe("fitBuckets", () => {
  it("returns one bucket per 5-point step from 0 to 95, even when empty", () => {
    const buckets = fitBuckets([], 60);
    expect(buckets).toHaveLength((BUCKET_MAX - 0) / BUCKET_SIZE);
    expect(buckets.map((b) => b.bucket)).toEqual([
      0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95,
    ]);
    expect(buckets.every((b) => b.count === 0)).toBe(true);
  });

  it("sorts a fit value into its bucket by floor division", () => {
    const buckets = fitBuckets([43], 0);
    expect(buckets.find((b) => b.bucket === 40)?.count).toBe(1);
    expect(buckets.find((b) => b.bucket === 45)?.count).toBe(0);
  });

  it("treats a bucket's lower bound as inclusive, the upper as exclusive", () => {
    const buckets = fitBuckets([59, 60, 64, 65], 0);
    expect(buckets.find((b) => b.bucket === 55)?.count).toBe(1); // 59
    expect(buckets.find((b) => b.bucket === 60)?.count).toBe(2); // 60, 64
    expect(buckets.find((b) => b.bucket === 65)?.count).toBe(1); // 65
  });

  it("clamps a fit of exactly 100 into the last bucket rather than a 21st", () => {
    const buckets = fitBuckets([100], 0);
    expect(buckets).toHaveLength(20);
    expect(buckets.find((b) => b.bucket === 95)?.count).toBe(1);
  });

  it("marks a bucket 'above' exactly at the threshold, not strictly past it", () => {
    // The slider steps by 5 and buckets are 5 wide, so a threshold always
    // lands exactly on a bucket boundary — this is the split that colours
    // the chart, and getting the boundary wrong miscolours one whole bar.
    const buckets = fitBuckets([], 60);
    expect(buckets.find((b) => b.bucket === 55)?.above).toBe(false);
    expect(buckets.find((b) => b.bucket === 60)?.above).toBe(true);
  });

  it("threshold 0 marks every bucket above; a threshold past 95 marks none", () => {
    expect(fitBuckets([], 0).every((b) => b.above)).toBe(true);
    expect(fitBuckets([], 100).every((b) => b.above)).toBe(false);
  });

  it("counts real fit values from the harvest into the right buckets", () => {
    const jobs = JSON.parse(
      readFileSync(join(process.cwd(), "database/harvest/jobs.json"), "utf8")
    );
    const rows = Array.isArray(jobs) ? jobs : jobs.jobs;
    const fits = rows.map((r: { fit: number }) => r.fit);
    const buckets = fitBuckets(fits, 60);
    const total = buckets.reduce((n, b) => n + b.count, 0);
    // Every row lands in exactly one bucket — none dropped, none double-counted.
    expect(total).toBe(fits.length);
  });
});

describe("countExcluded", () => {
  it("counts strictly below the threshold, matching rowPasses's own `<`", () => {
    expect(countExcluded([59, 60, 61], 60)).toBe(1);
  });

  it("is 0 when the threshold is 0 — nothing is excluded", () => {
    expect(countExcluded([1, 50, 99], 0)).toBe(0);
  });

  it("matches the measured figure for the current harvest at the default threshold", () => {
    // 225 of 841, among LIVE rows specifically 225 of 825 — the number the
    // Figure's claim line states. Pinned here so a re-harvest that changes
    // it is caught the same way bug #122's stale "44 groups" was.
    const jobs = JSON.parse(
      readFileSync(join(process.cwd(), "database/harvest/jobs.json"), "utf8")
    );
    const rows = Array.isArray(jobs) ? jobs : jobs.jobs;
    const fits = rows
      .filter((r: { live: string }) => r.live === "live")
      .map((r: { fit: number }) => r.fit);
    expect(fits.length).toBe(825);
    expect(countExcluded(fits, 60)).toBe(225);
  });
});
