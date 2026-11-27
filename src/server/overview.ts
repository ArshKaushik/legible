import "server-only";

import { readState } from "@/lib/db";
import { overviewInputsFor, type DataMode } from "@/lib/dev/worst-case";
import { buildOverview, type Overview } from "@/lib/overview";
import { mergeIdeas } from "@/lib/social";
import { getCompanies, getFacets, getFunded, getJobs, getMeta, getNewGrad } from "./harvest";
import { getPendingStatus } from "./pending";
import { readRefreshStatus } from "./refresh";
import { getSkillAnalysis } from "./skill-analysis";
import { getSocial } from "./social";

/**
 * Gathers Home's inputs from the loaders the other pages already use (each
 * is request-cached), then hands them to the pure `buildOverview`. A section
 * whose data is missing — a fresh checkout with no harvest yet — degrades to
 * empty rather than failing the page.
 */
export async function getOverview(today: string, mode: DataMode = "demo"): Promise<Overview> {
  const [jobs, facets, meta, companies, funded, newgrad, state, pending, refresh, skill, social] =
    await Promise.all([
      getJobs().catch(() => []),
      getFacets().catch(() => ({})),
      getMeta().catch(() => null),
      getCompanies().catch(() => []),
      getFunded().catch(() => []),
      getNewGrad().catch(() => []),
      readState(),
      getPendingStatus(),
      readRefreshStatus(),
      getSkillAnalysis().catch(() => null),
      getSocial().catch(() => null),
    ]);

  return buildOverview(overviewInputsFor(mode, {
    today,
    jobs,
    facets,
    meta,
    refresh,
    state,
    pending,
    queue: skill?.queue ?? [],
    months: skill?.months ?? [],
    weeks: social?.weeks ?? [],
    ideas: social ? mergeIdeas(social.ideas, state.myIdeas) : [],
    books: social?.books ?? [],
    newgrad,
    funded,
    companies: companies.length,
  }));
}
