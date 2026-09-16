import { readState } from "@/lib/db";

/**
 * The cheap half of cross-browser sync: `{"seq":41}`, about 20 bytes.
 *
 * Chrome and Safari share no storage — not localStorage, not
 * BroadcastChannel, nothing — so the only thing that crosses between them is
 * `database/state.json` itself. Polling THIS rather than the whole state is
 * what makes a 4-second interval reasonable: the few-KB state is only
 * fetched once this number actually changes (see `use-status-store.tsx`).
 *
 * `force-dynamic` because the whole point is reading a file that changes
 * under us — a cached answer here would report a stale `seq` forever, which
 * is precisely the bug this endpoint exists to avoid.
 */
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const { seq } = await readState();
  return Response.json(
    { seq },
    { headers: { "Cache-Control": "no-store" } }
  );
}
