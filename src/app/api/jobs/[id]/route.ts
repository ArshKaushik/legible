import { getBuildId, getDescription, getJobIndex } from "@/server/harvest";

/**
 * The lazy half of the detail panel: `{ desc, fitc, pric, start, startx }`,
 * average 5.5KB — everything the slim row payload deliberately omits.
 * "Today you pay 4.8MB up front to render 5.5KB" is exactly the bug this
 * route exists to fix.
 *
 * The 4.8MB description map is parsed once per process, not once per
 * request: `getDescription()` already goes through `@/server/harvest`'s own
 * `globalThis` memo (keyed on `meta.json`'s `buildId`), so this route adds no
 * caching of its own for that — it would just be a second, redundant memo.
 *
 * Not blindly `Cache-Control: immutable`: `id` is a stable ATS requisition
 * id, but the requisition's OWN description text can genuinely change
 * between harvests — a company editing a live JD keeps the same id. An
 * immutable header on a URL with no version in it would let a browser serve
 * a description from a closed-out build forever, even past a hard refresh.
 * An ETag built from `buildId` gets the same effect SAFELY: the common case
 * (opening the same row twice, same build) is served from the browser's own
 * cache via a 304 with no body at all, and a `pnpm refresh` correctly
 * invalidates it without needing a versioned URL.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
): Promise<Response> {
  const { id } = await params;
  const [index, buildId] = await Promise.all([getJobIndex(), getBuildId()]);
  const job = index.get(id);

  if (!job) {
    return Response.json({ error: `no job with id "${id}"` }, { status: 404 });
  }

  const etag = `"${buildId}-${id}"`;
  if (request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }

  const desc = await getDescription(id);

  return Response.json(
    { desc, fitc: job.fitc, pric: job.pric, start: job.start, startx: job.startx },
    {
      headers: {
        ETag: etag,
        "Cache-Control": "private, max-age=3600, must-revalidate",
      },
    }
  );
}
