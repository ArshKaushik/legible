import { getJobs } from "@/server/harvest";
import { searchBits } from "@/server/search-index";

/**
 * A Route Handler, not a Server Action — deliberately. Server Actions are
 * POST-only and Next serialises them per client, so a response for `"des"`
 * can land after `"design"` and clobber it, with no built-in cancellation.
 * `GET` is cancellable with the client's own `AbortController` (phase 6b)
 * and cacheable, neither of which a Server Action gives you.
 *
 * `{ n, bits }`: `n` is the FULL row count the bitset spans (841, not the
 * match count) — the client needs it to know how many bits to read, and it
 * is what makes the response a fixed, constant size regardless of how many
 * rows actually matched: ~144 base64 characters whether `q` matches 3 rows
 * or 800.
 */
export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();

  const jobs = await getJobs();
  const bits = await searchBits(q);

  return Response.json(
    { n: jobs.length, bits },
    { headers: { "Cache-Control": "private, max-age=60" } }
  );
}
