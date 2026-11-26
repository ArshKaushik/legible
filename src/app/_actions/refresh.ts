"use server";

import { startRefresh, type StartResult } from "@/server/refresh";

/** The rail's "Refresh jobs" button. Returns at once; the run reports its
 *  progress through /api/refresh. */
export async function startRefreshAction(): Promise<StartResult> {
  return startRefresh();
}
