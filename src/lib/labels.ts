/**
 * Display labels for the harvest's stored codes.
 *
 * The data keeps machine values (`mid`, `series-a`, `none-open`, `ashby`)
 * because filters, URLs and the scorer match on them. The interface showed
 * those codes as-is, which read as unfinished: a "62d · very-stale" cell, a
 * `series-a` pill, an "any" select. Every place a code reaches the screen
 * goes through here instead, so a label is written once (2026-11-25).
 *
 * Unknown codes fall back to sentence case with hyphens as spaces, so a new
 * value from a refresh still reads as words rather than as a slug.
 */

/** "very-stale" → "Very stale"; null/empty → null. */
export function sentence(code: string | null | undefined): string | null {
  if (!code) return null;
  const words = code.replace(/[-_]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : null;
}

function lookup(map: Record<string, string>, code: string | null | undefined): string | null {
  if (!code) return null;
  return map[code] ?? sentence(code);
}

const SENIORITY: Record<string, string> = {
  junior: "Junior",
  mid: "Mid",
  senior: "Senior",
  staff: "Staff",
  founding: "Founding",
  unspecified: "Not stated",
};

const WORKPLACE: Record<string, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
};

const PLATFORM: Record<string, string> = {
  ashby: "Ashby",
  greenhouse: "Greenhouse",
  lever: "Lever",
  workday: "Workday",
  smartrecruiters: "SmartRecruiters",
  amazon: "Amazon",
  meta: "Meta",
  corpus: "Saved job ad",
};

const FAMILY: Record<string, string> = {
  product: "Product design",
  "brand-marketing": "Brand and marketing",
  "design-engineer": "Design engineering",
  "design-systems": "Design systems",
  research: "Research",
  content: "Content design",
  engineering: "Engineering",
  hardware: "Hardware",
  other: "Other",
};

const KIND: Record<string, string> = {
  "full-time": "Full-time",
  internship: "Internship",
  "new-grad": "New grad",
};

const SPONSORSHIP: Record<string, string> = {
  unstated: "Not stated",
  "explicit-yes": "Yes",
  "explicit-no": "No",
};

const CODE: Record<string, string> = {
  none: "No code expected",
  "reads-code": "Reads code",
  prototypes: "Prototypes in code",
  "ships-production": "Ships production code",
};

const LEVEL: Record<string, string> = { low: "Low", medium: "Medium", high: "High" };

const LIVE: Record<string, string> = {
  all: "Any",
  live: "Live",
  closed: "Closed",
  unverified: "Unverified",
};

const YES_NO: Record<string, string> = { yes: "Yes", no: "No" };

const ROUND: Record<string, string> = {
  "pre-seed": "Pre-seed",
  seed: "Seed",
  "series-a": "Series A",
  "series-b": "Series B",
  "series-c": "Series C",
  "series-d": "Series D",
  "series-e": "Series E",
  "series-f": "Series F",
  undisclosed: "Round undisclosed",
  // Stages, not rounds, but stored in the same field on Companies.
  growth: "Growth",
  "late-stage": "Late stage",
  public: "Public",
};

/** Where a Social post goes (`social.json` ideas' `platform`), not the ATS above. */
const SOCIAL_PLATFORM: Record<string, string> = {
  linkedin: "LinkedIn",
  x: "X",
};

const PROGRAM: Record<string, string> = {
  newgrad: "New grad program",
  apprenticeship: "Apprenticeship",
  intern: "Internship",
  none: "No design program",
  "none-open": "Closed this cycle",
};

export const seniorityLabel = (v: string | null | undefined) => lookup(SENIORITY, v);
export const workplaceLabel = (v: string | null | undefined) => lookup(WORKPLACE, v);
export const platformLabel = (v: string | null | undefined) => lookup(PLATFORM, v);
export const familyLabel = (v: string | null | undefined) => lookup(FAMILY, v);
export const kindLabel = (v: string | null | undefined) => lookup(KIND, v);
export const sponsorshipLabel = (v: string | null | undefined) => lookup(SPONSORSHIP, v);
export const codeLabel = (v: string | null | undefined) => lookup(CODE, v);
export const levelLabel = (v: string | null | undefined) => lookup(LEVEL, v);
export const liveLabel = (v: string | null | undefined) => lookup(LIVE, v);
export const yesNoLabel = (v: string | null | undefined) => lookup(YES_NO, v);
export const roundLabel = (v: string | null | undefined) => lookup(ROUND, v);
export const socialPlatformLabel = (v: string | null | undefined) => lookup(SOCIAL_PLATFORM, v);
export const programLabel = (v: string | null | undefined) => lookup(PROGRAM, v);

/** Staleness reads mid-phrase ("62d · very stale"), so it stays lower case. */
export function stalenessLabel(v: string | null | undefined): string | null {
  return v ? v.replace(/-/g, " ") : null;
}

/** "5+ yrs" — years of experience asked for. */
export function yearsLabel(yoe: number | null | undefined): string | null {
  return yoe == null ? null : `${yoe}+ yrs`;
}

/** The label for one filter's option, by filter key. */
export function filterOptionLabel(key: string, value: string): string {
  const byKey: Record<string, (v: string) => string | null> = {
    fam: familyLabel,
    sen: seniorityLabel,
    plat: platformLabel,
    fric: levelLabel,
    kind: kindLabel,
    spons: sponsorshipLabel,
    ai: yesNoLabel,
    wp: workplaceLabel,
    live: liveLabel,
  };
  return (byKey[key] ?? sentence)(value) ?? value;
}

/* ─ numbers, plurals and dates (break-ui pass, 2026-11-25) ──────────────── */

/** "1,284" — every count shown to a person, never a bare `1284`. */
export function count(n: number): string {
  return n.toLocaleString("en-US");
}

/** "1 role", "12 roles", "1,284 records". The plural is given, not guessed,
 *  because English plurals are irregular ("company" → "companies"). */
export function plural(n: number, one: string, many: string): string {
  return `${count(n)} ${n === 1 ? one : many}`;
}

/** "4–6", or "36" when both ends are the same: a range of one value read as
 *  a typo ("36–36", "0–0"). */
export function range(lo: number, hi: number): string {
  return lo === hi ? count(lo) : `${count(lo)}–${count(hi)}`;
}

/** The noun alone, for phrases that place the number elsewhere ("of 1 move"). */
export function noun(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(iso: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? [Number(m[1]), Number(m[2]) - 1, Number(m[3])] : null;
}

/** "Dec 1" — short enough for a table cell, where a date must never be cut. */
export function shortDate(iso: string | null | undefined): string | null {
  const p = iso ? parts(iso) : null;
  return p ? `${MONTHS[p[1]]} ${p[2]}` : (iso ?? null);
}

/** "1 Dec 2026" — the detail panel's form. */
export function longDate(iso: string | null | undefined): string | null {
  const p = iso ? parts(iso) : null;
  return p ? `${p[2]} ${MONTHS[p[1]]} ${p[0]}` : (iso ?? null);
}

/** "Nov 2026" from "2026-11": a month-only date, as the research lists store
 *  them. Anything else passes through unchanged. */
export function monthLabel(ym: string | null | undefined): string | null {
  const m = ym ? /^(\d{4})-(\d{2})$/.exec(ym) : null;
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : (ym ?? null);
}

/** "7,000" from "7000", "~30" left as it is: a team size as the research
 *  stored it, with the thousands separator the rest of the app uses. Text
 *  that is not a plain number passes through. */
export function teamSize(v: string | null | undefined): string | null {
  const m = v ? /^(~?)(\d+)$/.exec(v) : null;
  return m ? `${m[1]}${count(Number(m[2]))}` : (v ?? null);
}
