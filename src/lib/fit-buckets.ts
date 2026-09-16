/**
 * Bucketing for the fit histogram (phase 12a), pure and separate from the
 * chart component for the usual reason: this is the part with actual logic
 * (which bucket a fit value falls in, which side of the threshold a bucket
 * is on), and it needs to stay correct independent of whatever Recharts
 * does with the result.
 *
 * The chart's own x-axis is a FIXED 0–95 in steps of 5 (`BUCKET_SIZE`,
 * matching the fit slider's own `step={5}` and `max={95}` in `filter-bar.tsx`
 * exactly) rather than derived from whatever range the current data happens
 * to span. A data-derived axis would resize every time a filter changes what
 * rows are visible, which is exactly the kind of movement that makes a
 * "what am I cutting" chart hard to read from one filter change to the next.
 */

export const BUCKET_SIZE = 5;
/** One past the slider's own `max={95}` — the last bucket is `[95, 100)`. */
export const BUCKET_MAX = 100;

export type FitBucket = {
  /** The bucket's lower bound — also its label and its chart x-value. */
  bucket: number;
  /** Rows in `[bucket, bucket + BUCKET_SIZE)` from the input array. */
  count: number;
  /** Whether this bucket clears the CURRENT threshold — the colour split. */
  above: boolean;
};

/**
 * One row per possible bucket, `0` to `95` in steps of `BUCKET_SIZE`, even
 * where `count` is 0 — a fixed set of bars, not just the ones with data, so
 * the x-axis never jumps as filters narrow what is visible.
 *
 * `fits` should already exclude the current fit filter itself (every OTHER
 * active filter still applies) — that is what makes the excluded bars
 * visible at all, since `rowPasses` would otherwise have already dropped
 * every row below the threshold before this ever sees them.
 */
export function fitBuckets(fits: readonly number[], threshold: number): FitBucket[] {
  const counts = new Map<number, number>();
  for (let b = 0; b < BUCKET_MAX; b += BUCKET_SIZE) counts.set(b, 0);

  for (const fit of fits) {
    // Clamped so a 100 (the top of the scale, inclusive) lands in the last
    // bucket rather than falling one past every declared bucket.
    const bucket = Math.min(
      Math.floor(fit / BUCKET_SIZE) * BUCKET_SIZE,
      BUCKET_MAX - BUCKET_SIZE
    );
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort(([a], [b]) => a - b)
    .map(([bucket, count]) => ({ bucket, count, above: bucket >= threshold }));
}

/** How many of `fits` the threshold excludes — the `Figure` claim's number. */
export function countExcluded(fits: readonly number[], threshold: number): number {
  return fits.reduce((n, fit) => (fit < threshold ? n + 1 : n), 0);
}
