import type { Metadata } from "next";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { PageHeader } from "@/components/page-header";
import { ImportView } from "@/components/import/import-view";
import { getJobIndex, getOldKeys } from "@/server/harvest";
import type { PendingItem } from "@/lib/import-resolve";
import type { JobRow } from "@/lib/job";

export const metadata: Metadata = { title: "Resolve imported records" };

/** The fields that actually distinguish two same-title reqs, and nothing else. */
export type Candidate = Pick<
  JobRow,
  "id" | "co" | "t" | "loc" | "workplace" | "postedISO" | "days" | "stale" | "live" | "url"
>;

export default async function ImportPage() {
  let items: PendingItem[] = [];
  let unreadable: string | null = null;
  try {
    items = JSON.parse(
      await readFile(join(process.cwd(), "database/import-pending.json"), "utf8")
    ) as PendingItem[];
  } catch (e) {
    unreadable =
      (e as NodeJS.ErrnoException).code === "ENOENT"
        ? "no-file"
        : `could not read database/import-pending.json: ${(e as Error).message}`;
  }

  // Candidates are resolved HERE, on the server, because the whole point of
  // this page is showing what distinguishes two otherwise-identical rows —
  // and those fields live in the harvest, not in the pending file.
  const index = unreadable === "no-file" ? null : await getJobIndex();
  const candidates: Record<string, Candidate> = {};
  if (index) {
    for (const item of items) {
      for (const id of item.candidates) {
        const job = index.get(id);
        if (!job) continue;
        candidates[id] = {
          id: job.id, co: job.co, t: job.t, loc: job.loc, workplace: job.workplace,
          postedISO: job.postedISO, days: job.days, stale: job.stale, live: job.live,
          url: job.url,
        };
      }
    }
  }

  // Measured here rather than quoted. The plan's "44 groups / 101 rows" was
  // an 860-row harvest; this one has 841, so a hardcoded number would be a
  // user-facing claim that drifts every time the pipeline runs.
  const collisions = index
    ? Object.values(await getOldKeys()).filter((ids) => ids.length > 1)
    : [];
  const rowsLost = collisions.reduce((n, ids) => n + ids.length - 1, 0);

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Resolve imported records"
        lede={
          collisions.length
            ? `The old job key was company plus title, which collapses ${collisions.length} groups of requisitions in this harvest into one record each — ${rowsLost} rows that could not keep their own status. No heuristic separates them: location does not, since the same company posts the same title in the same city. So these ask instead of guessing.`
            : "The old job key was company plus title, so a record could belong to several requisitions at once. Anything the import could not place with certainty is asked about here rather than guessed."
        }
      />
      <ImportView items={items} candidates={candidates} unreadable={unreadable} />
    </div>
  );
}
