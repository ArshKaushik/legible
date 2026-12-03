import type { JobRow, NewGrad } from "@/lib/job";

/**
 * New Grad 2027 cards can carry a status (2026-12-01, the user's request:
 * DoorDash's entry-level role had nowhere to record the final round).
 *
 * A card's status lives in `state.jobs`, the same map as a role's, so it
 * reuses the save path, the change log and the status picker. Two cases:
 *
 * - The card's posting is also in Open roles (its `source_url` is a row's
 *   `url`): the card uses THAT role's id, so one application is one record
 *   and Pipeline shows it once.
 * - It is not: the card gets its own id, `newgrad_<company>`. The `newgrad_`
 *   prefix fits the `{ats}_{job_id}` shape the schema checks, and is how the
 *   importer, `verify-db` and Pipeline tell these apart from harvested roles.
 */
export const NEWGRAD_PREFIX = "newgrad_";

export function isNewGradId(id: string): boolean {
  return id.startsWith(NEWGRAD_PREFIX);
}

/** "Airbnb / Spotify / Dropbox (grouped)" → "newgrad_airbnb-spotify-dropbox-grouped". */
export function newGradOwnId(company: string): string {
  const slug = company
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return NEWGRAD_PREFIX + (slug || "unnamed");
}

/** The id a card's status is stored under: its Open roles row if it has one. */
export function newGradStatusId(entry: NewGrad, jobIdByUrl: ReadonlyMap<string, string>): string {
  return (entry.source_url && jobIdByUrl.get(entry.source_url)) || newGradOwnId(entry.company);
}

/** The requisition's name without its trailing "(8188161)" number. */
export function newGradRoleName(entry: NewGrad): string {
  const req = entry.benchmark_req?.replace(/\s*\([^)]*\)\s*$/, "").trim();
  // "New grad program" whatever the card's type: the type label says what the
  // company offers ("No design program"), not what you applied to.
  return req || "New grad program";
}

/**
 * A card as a Pipeline row. Only the fields Pipeline's cells read carry
 * meaning; the rest are neutral (no fit, no comp, no posted date), because
 * a card is research about a company's programme, not a scored posting.
 */
export function newGradRow(entry: NewGrad, i: number): JobRow {
  return {
    id: newGradOwnId(entry.company),
    i,
    co: entry.company,
    t: newGradRoleName(entry),
    fam: "",
    arch: "",
    sen: "",
    tsen: "",
    yoe: null,
    loc: null,
    workplace: null,
    lo: null,
    hi: null,
    plat: "",
    ats: "newgrad",
    fric: "low",
    ai: "no",
    aitool: "no",
    code: "",
    spons: "",
    fit: 0,
    fitc: {},
    pri: 0,
    pric: {},
    live: "live",
    kind: "full-time",
    origin: "newgrad",
    postedISO: null,
    days: null,
    stale: null,
    dl: null,
    dlk: null,
    start: null,
    startx: null,
    url: entry.source_url || null,
    src: "newgrad",
    alsocorpus: false,
    legacyKey: "",
  };
}
