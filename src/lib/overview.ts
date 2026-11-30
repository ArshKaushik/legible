/**
 * Home: where you stand across the whole project, and what needs you.
 *
 * Pure. `src/server/overview.ts` gathers the inputs from the same loaders
 * every other page uses; this turns them into what Home renders, so every
 * rule below is unit-testable with a fixed "today". Nothing here is a new
 * data source: each number is one the linked page already shows in full.
 */

import type { State } from "./db/schema";
import { buildFilterParsers, defaultFilters, rowPasses } from "./filters";
import type { PendingStatus } from "./import-resolve";
import type { Facets, Funded, JobRow, Meta, NewGrad } from "./job";
import { plural } from "./labels";
import { STALE_AFTER_DAYS, ageLabel, daysBetween, type RefreshStatus } from "./refresh";
import type { MonthRow, QueueRow } from "./skill-analysis";
import { currentMonth, parseISODate } from "./skill-analysis-dates";
import type { Book, Idea, Week } from "./social";
import { STATUSES, statusLabel } from "./statuses";

export type OverviewInputs = {
  /** Local date, YYYY-MM-DD — the same "today" the rail uses. */
  today: string;
  jobs: JobRow[];
  facets: Facets;
  meta: Meta | null;
  refresh: RefreshStatus;
  state: State;
  pending: PendingStatus;
  queue: QueueRow[];
  months: MonthRow[];
  weeks: Week[];
  ideas: Idea[];
  books: Book[];
  newgrad: NewGrad[];
  funded: Funded[];
  companies: number;
};

export type Attention = {
  /** `urgent` is overdue or broken; `soon` is time-boxed; `note` is a nudge. */
  tone: "urgent" | "soon" | "note";
  text: string;
  href: string;
};

export type Overview = {
  attention: Attention[];
  apply: {
    matching: number;
    p1: number;
    total: number;
    companies: number;
    added: number | null;
    refreshed: string | null;
    stale: boolean;
    tracked: number;
    byStatus: { v: string; label: string; count: number }[];
  };
  plan: {
    movesDone: number;
    movesTotal: number;
    next: { id: string; move: string; deadline: string; due: string | null } | null;
    checkpoint: { label: string; result: "pass" | "fail" | null };
    weeksShipped: number;
    weeksTotal: number;
    nextWeek: { n: number; big: string } | null;
    ideasPosted: number;
    ideasTotal: number;
    chaptersRead: number;
    chaptersTotal: number;
  };
  research: {
    eligible: string[];
    newgradTotal: number;
    hiring: number;
    fundedTotal: number;
    companies: number;
  };
};

/** Due-soon window for plan moves, in days. */
export const DUE_SOON_DAYS = 14;
/** How close to a month's end its unmarked checkpoint starts to nag. */
export const CHECKPOINT_NAG_DAYS = 7;

const OPEN_INTENT = new Set(["save-later", "interested", "reach-out"]);

function todayMs(today: string): number {
  return parseISODate(today.slice(0, 10)) ?? Date.UTC(1970, 0, 1);
}

/** "the move name up to its first colon" — queue `move` strings are long. */
export function shortMove(move: string): string {
  const head = move.split(":")[0].trim();
  return head.length > 60 ? `${head.slice(0, 57)}…` : head;
}

function lastDayOfMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${key}-${String(d).padStart(2, "0")}`;
}

export function buildOverview(x: OverviewInputs): Overview {
  const now = todayMs(x.today);
  const attention: Attention[] = [];

  // --- jobs ------------------------------------------------------------
  const defaults = defaultFilters(buildFilterParsers(x.facets));
  const matching = x.jobs.filter((j, i) => rowPasses(j, i, defaults, null));
  const refreshed = x.meta?.importedAt ?? null;
  const age = refreshed ? daysBetween(refreshed, x.today) : null;
  const stale = age !== null && age > STALE_AFTER_DAYS;

  // --- pipeline --------------------------------------------------------
  const byId = new Map(x.jobs.map((j) => [j.id, j]));
  const records = Object.entries(x.state.jobs).filter(([, r]) => r.status);
  const byStatus = STATUSES.map(({ v }) => ({
    v,
    label: statusLabel(v),
    count: records.filter(([, r]) => r.status === v).length,
  })).filter((s) => s.count > 0);
  const closedSaved = records.filter(
    ([id, r]) => OPEN_INTENT.has(r.status as string) && byId.get(id)?.live === "closed"
  ).length;

  // --- skill analysis -----------------------------------------------------
  const done = (id: string) => x.state.moves[id] === true;
  const dated = x.queue.filter((q) => parseISODate(q.deadline) !== null);
  const daysTo = (iso: string) => Math.round(((parseISODate(iso) as number) - now) / 86_400_000);
  const overdue = dated.filter((q) => !done(q.id) && daysTo(q.deadline) < 0);
  const soon = dated.filter(
    (q) => !done(q.id) && daysTo(q.deadline) >= 0 && daysTo(q.deadline) <= DUE_SOON_DAYS
  );
  const nextRow = x.queue.find((q) => !done(q.id)) ?? null;
  const next = nextRow
    ? {
        id: nextRow.id,
        move: shortMove(nextRow.move),
        deadline: nextRow.deadline,
        due: parseISODate(nextRow.deadline) === null ? null : dueLabel(daysTo(nextRow.deadline)),
      }
    : null;

  const cm = x.months.length ? currentMonth(x.months, now).month : null;
  const checkpoint = cm
    ? { label: cm.m, result: (x.state.checks[cm.key] ?? null) as "pass" | "fail" | null }
    : { label: "", result: null };
  const thisKey = x.today.slice(0, 7);
  const pastUnmarked = x.months.filter((m) => m.key < thisKey && !x.state.checks[m.key]);

  // --- social ----------------------------------------------------------
  const weeksShipped = x.weeks.filter((w) => x.state.weeks[String(w.n)]?.shipped).length;
  const nextWeekRow = x.weeks.find((w) => !x.state.weeks[String(w.n)]?.shipped) ?? null;
  const chaptersTotal = x.books.reduce((s, b) => s + b.chapters, 0);
  const chaptersRead = x.books.reduce(
    (s, b) => s + Object.keys(x.state.chapters[b.id] ?? {}).length,
    0
  );

  // --- research ---------------------------------------------------------
  const eligible = x.newgrad.filter((g) => g.may2027_eligible === true).map((g) => g.company);
  const hiring = x.funded.filter((f) => f.has_design_role === true).length;

  // --- needs attention, most pressing first ------------------------------
  if (x.refresh.state === "failed") {
    attention.push({
      tone: "urgent",
      text: x.refresh.interrupted
        ? "The last job refresh stopped before finishing"
        : "The last job refresh failed",
      href: "/jobs",
    });
  }
  if (x.pending.kind === "open") {
    attention.push({
      tone: "urgent",
      text: `${plural(x.pending.count, "imported record", "imported records")} still need${x.pending.count === 1 ? "s" : ""} a home`,
      href: "/import",
    });
  } else if (x.pending.kind === "error") {
    attention.push({ tone: "urgent", text: "Imported records could not be read", href: "/import" });
  }
  if (overdue.length === 1) {
    const q = overdue[0];
    attention.push({
      tone: "urgent",
      text: `${q.id} is ${dueLabel(daysTo(q.deadline))}: ${shortMove(q.move)}`,
      href: "/skill-analysis/queue",
    });
  } else if (overdue.length > 1) {
    const oldest = overdue.reduce((a, b) => (a.deadline < b.deadline ? a : b));
    attention.push({
      tone: "urgent",
      text: `${overdue.length} plan moves are past their deadline, ${oldest.id} by ${-daysTo(oldest.deadline)} days`,
      href: "/skill-analysis/queue",
    });
  }
  for (const q of soon) {
    attention.push({
      tone: "soon",
      text: `${q.id} is due ${dueLabel(daysTo(q.deadline))}: ${shortMove(q.move)}`,
      href: "/skill-analysis/queue",
    });
  }
  if (cm && cm.key === thisKey && !x.state.checks[cm.key]) {
    const left = Math.round(((parseISODate(lastDayOfMonth(cm.key)) as number) - now) / 86_400_000);
    if (left <= CHECKPOINT_NAG_DAYS) {
      attention.push({
        tone: "soon",
        text: `Mark the ${cm.m} checkpoint, ${left === 0 ? "due today" : `due in ${left} day${left === 1 ? "" : "s"}`}`,
        href: "/skill-analysis/plan",
      });
    }
  }
  if (pastUnmarked.length) {
    attention.push({
      tone: "note",
      text: `${pastUnmarked.length} past checkpoint${pastUnmarked.length === 1 ? " was" : "s were"} never marked`,
      href: "/skill-analysis/plan",
    });
  }
  if (stale && age !== null) {
    attention.push({ tone: "note", text: `Jobs last refreshed ${ageLabel(age)}`, href: "/jobs" });
  }
  if (closedSaved) {
    attention.push({
      tone: "note",
      text: `${closedSaved} role${closedSaved === 1 ? "" : "s"} you saved ha${closedSaved === 1 ? "s" : "ve"} closed`,
      href: "/pipeline",
    });
  }
  if (eligible.length) {
    attention.push({
      tone: "note",
      text: `${eligible.length} new-grad program${eligible.length === 1 ? " is" : "s are"} open to you now`,
      href: "/newgrad",
    });
  }

  return {
    attention,
    apply: {
      matching: matching.length,
      p1: matching.filter((j) => j.pri === 1).length,
      total: x.jobs.length,
      companies: x.companies,
      added: x.refresh.state === "done" ? x.refresh.summary.added : null,
      refreshed: age === null ? null : ageLabel(age),
      stale,
      tracked: records.length,
      byStatus,
    },
    plan: {
      movesDone: x.queue.filter((q) => done(q.id)).length,
      movesTotal: x.queue.length,
      next,
      checkpoint,
      weeksShipped,
      weeksTotal: x.weeks.length,
      nextWeek: nextWeekRow
        ? {
            n: nextWeekRow.n,
            // `big` is an idea id ("a1"); the week view resolves it to the
            // idea's title, and so must this, or Home prints "Week 1: a1".
            big: x.ideas.find((i) => i.id === nextWeekRow.big)?.title ?? nextWeekRow.move,
          }
        : null,
      ideasPosted: Object.keys(x.state.posted).length,
      ideasTotal: x.ideas.length,
      chaptersRead,
      chaptersTotal,
    },
    research: {
      eligible,
      newgradTotal: x.newgrad.length,
      hiring,
      fundedTotal: x.funded.length,
      companies: x.companies,
    },
  };
}

function dueLabel(days: number): string {
  if (days === 0) return "today";
  if (days > 0) return `in ${days} day${days === 1 ? "" : "s"}`;
  return `${-days} day${days === -1 ? "" : "s"} overdue`;
}
