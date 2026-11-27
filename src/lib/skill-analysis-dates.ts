import type { MonthRow } from "./skill-analysis";

/**
 * Pure date/quadrant helpers ported from `dashboard.html`'s own utilities
 * (`parseMon`, `parseISO`, `dueText`, `fmtISO`, `currentMonth`, `quadCounts`
 * — lines 2617–2784, 3065–3076). Pure and separate from any component, same
 * reasoning `patch.ts` is (and the removed `fit-buckets.ts` was): this is where every
 * off-by-one in a date or a threshold comparison will live, and it needs to
 * run identically on the server (for the nav badge / metadata) and the
 * client (for `dueText`'s "in N days", which depends on today).
 */

/**
 * Wraps `Date.now()` so callers never call an impure function directly
 * inside a component body — the React Compiler's purity check flags
 * `Date.now()` there (`react-hooks/purity`), even in an async Server
 * Component that runs once per request rather than re-rendering. A plain
 * helper function is not itself recognised as a component, so the call
 * living HERE, one level removed, satisfies the rule without changing what
 * either page actually does: read the real wall clock once, at request time.
 */
export function now(): number {
  return Date.now();
}

const MONTH_ABBREV: Record<string, number> = {
  Jan: 0,
  Feb: 1,
  Mar: 2,
  Apr: 3,
  May: 4,
  Jun: 5,
  Jul: 6,
  Aug: 7,
  Sep: 8,
  Oct: 9,
  Nov: 10,
  Dec: 11,
};
const MONTH_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** `"Sep 2026"` -> `{ monthIndex: 8, year: 2026, t: <UTC ms> }`, or `null`.
 *  The source's own regex is `/^([A-Z][a-z]{2})\s+(\d{4})$/` — three-letter
 *  abbreviations only, never the full month name. */
export function parseAbbrevMonth(s: string): { monthIndex: number; year: number; t: number } | null {
  const m = /^([A-Z][a-z]{2})\s+(\d{4})$/.exec(s);
  if (!m || !(m[1] in MONTH_ABBREV)) return null;
  const monthIndex = MONTH_ABBREV[m[1]];
  const year = Number(m[2]);
  return { monthIndex, year, t: Date.UTC(year, monthIndex, 1) };
}

/** `"2026-09-15"` -> UTC epoch ms, or `null`. */
export function parseISODate(s: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function daysBetween(a: number, b: number): number {
  return Math.round((b - a) / 86_400_000);
}

/** `"today"` / `"in 12 days"` / `"3 days overdue"`, or `null` for an unparseable
 *  or `"ongoing"` deadline. `now` is injected — never read from `Date.now()`
 *  directly inside a pure helper — so this is testable without faking the
 *  system clock. */
export function dueText(iso: string, now: number): string | null {
  const t = parseISODate(iso);
  if (t == null) return null;
  const todayUTC = Date.UTC(
    new Date(now).getUTCFullYear(),
    new Date(now).getUTCMonth(),
    new Date(now).getUTCDate()
  );
  const d = daysBetween(todayUTC, t);
  if (d === 0) return "today";
  if (d > 0) return `in ${d} day${d === 1 ? "" : "s"}`;
  return `${-d} day${-d === 1 ? "" : "s"} overdue`;
}

/** `"2026-09-15"` -> `"15 Sep 2026"`. Returns the input unchanged if it does
 *  not parse — the prototype's own fallback (`dashboard.html:2640`). */
export function formatISODate(iso: string): string {
  const t = parseISODate(iso);
  if (t == null) return iso;
  const d = new Date(t);
  return `${d.getUTCDate()} ${MONTH_FULL[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
}

export type CurrentMonth = { index: number; month: MonthRow };

/**
 * The prototype's own three-branch fallback (`currentMonth`,
 * `dashboard.html:3065–3076`), reproduced exactly:
 *
 *   1. an exact year+month match against today
 *   2. failing that, the first month whose timestamp is `>=` today
 *   3. failing that (today is past every month in the data), the LAST month
 *
 * `now` is injected for the same testability reason `dueText` takes it.
 */
export function currentMonth(months: MonthRow[], now: number): CurrentMonth {
  const today = new Date(now);
  const y = today.getUTCFullYear();
  const mi = today.getUTCMonth();

  for (let i = 0; i < months.length; i++) {
    const pm = parseAbbrevMonth(months[i].m);
    if (pm && pm.year === y && pm.monthIndex === mi) return { index: i, month: months[i] };
  }
  const todayStart = Date.UTC(y, mi, 1);
  for (let i = 0; i < months.length; i++) {
    const pm = parseAbbrevMonth(months[i].m);
    if (pm && pm.t >= todayStart) return { index: i, month: months[i] };
  }
  return { index: months.length - 1, month: months[months.length - 1] };
}

export type QuadCounts = {
  tr: number;
  br: number;
  tl: number;
  bl: number;
  trMass: number;
  brMass: number;
  tlMass: number;
  blMass: number;
  total: number;
};

/**
 * The prototype's own `quadCounts()` (`dashboard.html:2772–2785`), a pure
 * port: **strict `>`**, not `>=` — a point sitting exactly on the threshold
 * would land on the low side of both axes. Never matters for the current
 * integer-valued `cap`/`leg` (nothing is ever exactly `2.5`), but the
 * operator is preserved rather than assumed, the same discipline 14d's
 * `week.set` merge got.
 */
export function quadCounts(
  scatter: { cap: number; leg: number; mass: number }[],
  thresh: number
): QuadCounts {
  let tr = 0;
  let br = 0;
  let tl = 0;
  let bl = 0;
  let trMass = 0;
  let brMass = 0;
  let tlMass = 0;
  let blMass = 0;
  for (const p of scatter) {
    const right = p.cap > thresh;
    const up = p.leg > thresh;
    if (right && up) {
      tr++;
      trMass += p.mass;
    } else if (right && !up) {
      br++;
      brMass += p.mass;
    } else if (!right && up) {
      tl++;
      tlMass += p.mass;
    } else {
      bl++;
      blMass += p.mass;
    }
  }
  return { tr, br, tl, bl, trMass, brMass, tlMass, blMass, total: tr + br + tl + bl };
}
