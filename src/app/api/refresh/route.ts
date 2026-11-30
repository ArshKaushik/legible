import { readRefreshStatus } from "@/server/refresh";

export const dynamic = "force-dynamic";

/** Progress of the current or last job refresh, polled by the rail. */
export async function GET(): Promise<Response> {
  const status = await readRefreshStatus();
  return Response.json(status, { headers: { "Cache-Control": "no-store" } });
}
