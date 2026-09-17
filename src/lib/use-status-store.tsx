"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "sonner";
import { applyStatePatches } from "@/app/_actions/state";
// `@/lib/db/patch` DIRECTLY, never the `@/lib/db` barrel: the barrel is
// `import "server-only"` and would fail the build here. `patch.ts` has no
// runtime imports at all — that is exactly why 1b built it that way, so this
// module and the server run the identical reducer and an optimistic update
// cannot drift from what actually lands.
import { applyPatch, type Patch } from "@/lib/db/patch";
import type { State } from "@/lib/db/schema";
import type { JobStatus } from "@/lib/statuses";
import { mergeIdeas, type Idea } from "@/lib/social";
// Pure, and deliberately in their own module: this one imports the server
// action, so anything reaching them through here could not be imported
// outside a server-component graph. See `status-merge.ts`.
import { statusMapOf, shouldAdopt, type StatusMap } from "@/lib/status-merge";

export { mergeStatus, statusMapOf, shouldAdopt, type StatusMap } from "@/lib/status-merge";

/**
 * The one client-side owner of user state.
 *
 * Seeded once from the root layout (an RSC reading `readState()`), which does
 * not re-render on navigation — so `/jobs` and `/pipeline` share one seed
 * rather than each fetching. Realistically tens of job records, a few KB.
 *
 * Deliberately NOT joined into the RSC rows payload, and no
 * `revalidatePath` anywhere: revalidating would re-render the tree and
 * re-ship the 54KB row payload on every status toggle. The action returns
 * the new state, this provider swaps it in, and `JobsView` merges it into
 * rows with a `useMemo` — which, combined with `getRowId`/`getItemKey` from
 * 3c and 7a, is what keeps a status change from resetting scroll position.
 */

const CHANNEL = "legible.state";
/** ~20 bytes per poll, paused while the tab is hidden. */
const POLL_MS = 4_000;

type StatusStore = {
  /** Optimistic during a write, authoritative the rest of the time. */
  state: State;
  statusMap: StatusMap;
  setStatus: (id: string, status: JobStatus | null) => void;
  setNote: (id: string, note: string) => void;
  setApplied: (id: string, date: string | null) => void;
  setPosted: (id: string, done: boolean) => void;
  addIdea: (title: string, why?: string, li?: string) => void;
  removeIdea: (id: string) => void;
  setChapter: (book: string, chapter: number, posted: boolean) => void;
  setWeek: (week: string, patch: { shipped?: boolean; result?: string }) => void;
  setMoveDone: (id: string, done: boolean) => void;
  /** `null` clears the month — the Calendar view's click-to-clear toggle. */
  setCheck: (month: string, value: "pass" | "fail" | null) => void;
  /** True while a write is in flight — 9b's select reads this. */
  pending: boolean;
};

const StatusContext = createContext<StatusStore | null>(null);

export function StatusProvider({
  initialState,
  children,
}: {
  initialState: State;
  children: React.ReactNode;
}) {
  const [state, setState] = useState(initialState);
  const [pending, startTransition] = useTransition();

  // The SAME reducer the server runs. `now` is injected (never read inside
  // `patch.ts`) precisely so both sides can run it: the client's clock only
  // decides the `updatedAt`/auto-stamped `applied` it shows for one
  // round-trip, and the server's answer overwrites it when the write lands.
  // `ref` builds the human-readable `changes.jsonl` label, which is a
  // write-side concern — the client never logs, so a stub is correct here
  // rather than a duplicated resolver that could disagree with the log.
  const [optimistic, addOptimistic] = useOptimistic(state, (base: State, patch: Patch) =>
    applyPatch(base, patch, { now: new Date().toISOString(), ref: () => "" }).next
  );

  // `state` is read inside async callbacks below, where the closed-over value
  // would be the one from the render that created the callback. A ref is the
  // version that is always current — this is the seq the adopt rule compares
  // against, so a stale read here would let an old poll clobber a new write.
  const seqRef = useRef(state.seq);
  useEffect(() => {
    seqRef.current = state.seq;
  }, [state.seq]);

  const channelRef = useRef<BroadcastChannel | null>(null);

  const apply = useCallback(
    (patches: Patch[]) => {
      startTransition(async () => {
        for (const patch of patches) addOptimistic(patch);
        const result = await applyStatePatches(patches);
        if (!result.ok) {
          // A swallowed write failure is the exact thing this rebuild exists
          // to prevent, so it is loud. `locked` names the other process,
          // `corrupt` points at `.backups/` — see the action's own comment
          // for why it returns typed codes instead of throwing.
          toast.error(result.message, {
            description: result.issues?.join("\n"),
            duration: 8_000,
          });
          return;
        }
        setState(result.state);
        // Same browser, other tabs. Does not echo back to this one.
        channelRef.current?.postMessage({ seq: result.state.seq, state: result.state });
      });
    },
    [addOptimistic, startTransition]
  );

  const setStatus = useCallback(
    (id: string, status: JobStatus | null) => apply([{ kind: "job.status", id, status }]),
    [apply]
  );
  const setNote = useCallback(
    (id: string, note: string) => apply([{ kind: "job.note", id, note }]),
    [apply]
  );
  const setApplied = useCallback(
    (id: string, date: string | null) => apply([{ kind: "job.applied", id, date }]),
    [apply]
  );
  const setPosted = useCallback(
    (id: string, done: boolean) => apply([{ kind: "post.set", id, done }]),
    [apply]
  );
  const addIdea = useCallback(
    (title: string, why?: string, li?: string) =>
      // Client-generated so a retry after a flaky response is a no-op rather
      // than a duplicate (`idea.add`'s own reducer comment) — base36 time
      // plus a random suffix, since two adds in the same millisecond are
      // otherwise indistinguishable ids.
      apply([
        {
          kind: "idea.add",
          id: `mine-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
          title,
          why,
          li,
        },
      ]),
    [apply]
  );
  const removeIdea = useCallback(
    (id: string) => apply([{ kind: "idea.remove", id }]),
    [apply]
  );
  const setChapter = useCallback(
    (book: string, chapter: number, posted: boolean) =>
      apply([{ kind: "chapter.set", book, chapter, posted }]),
    [apply]
  );
  const setWeek = useCallback(
    // Whichever field is OMITTED here is preserved by the reducer, not
    // cleared — `patch.ts`'s own `week.set` case reads `current.shipped`/
    // `current.result` when the corresponding patch field is `undefined`.
    // Callers must never pass a field they don't mean to touch.
    (week: string, patch: { shipped?: boolean; result?: string }) =>
      apply([{ kind: "week.set", week, ...patch }]),
    [apply]
  );
  const setMoveDone = useCallback(
    (id: string, done: boolean) => apply([{ kind: "move.set", id, done }]),
    [apply]
  );
  const setCheck = useCallback(
    // `null` CLEARS the month, which is what makes the Calendar view's
    // click-the-active-button-to-clear behaviour (`dashboard.html:4245`) a
    // plain patch rather than a special case: `patch.ts`'s `check.set` runs
    // `setPath(state, target, patch.value)`, and `setPath` deletes on null.
    // `month` must be the `YYYY-MM` key, never the `"Sep 2026"` display
    // label — `ChecksSchema` rejects the label, by design.
    (month: string, value: "pass" | "fail" | null) =>
      apply([{ kind: "check.set", month, value }]),
    [apply]
  );

  /* ─ same browser, multiple tabs ───────────────────────────────────────── */

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(CHANNEL);
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent<{ seq: number; state: State }>) => {
      if (shouldAdopt(event.data.seq, seqRef.current)) setState(event.data.state);
    };
    return () => {
      channelRef.current = null;
      channel.close();
    };
  }, []);

  /* ─ different browsers ────────────────────────────────────────────────── */

  // Chrome and Safari share no storage of any kind, so the only thing that
  // crosses is the file on disk. `seq` is the cheap question — 20 bytes —
  // and the few-KB state is only fetched once the answer actually changes.
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;

    const poll = async () => {
      try {
        const res = await fetch("/api/state/seq", { cache: "no-store" });
        if (!res.ok) return;
        const { seq } = (await res.json()) as { seq: number };
        if (!shouldAdopt(seq, seqRef.current)) return;
        const full = await fetch("/api/state", { cache: "no-store" });
        if (!full.ok) return;
        const next = (await full.json()) as State;
        // Re-checked after the await: a write of our own may have landed
        // while the second request was in flight.
        if (shouldAdopt(next.seq, seqRef.current)) setState(next);
      } catch {
        // A dropped poll is not worth a toast — the next one is 4s away, and
        // the dev server restarting mid-poll is the common cause.
      }
    };

    const start = () => {
      if (timer === null) timer = setInterval(poll, POLL_MS);
    };
    const stop = () => {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else {
        void poll(); // catch up immediately on return, don't wait 4s
        start();
      }
    };

    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const value = useMemo<StatusStore>(
    () => ({
      state: optimistic,
      statusMap: statusMapOf(optimistic),
      setStatus,
      setNote,
      setApplied,
      setPosted,
      addIdea,
      removeIdea,
      setChapter,
      setWeek,
      setMoveDone,
      setCheck,
      pending,
    }),
    [
      optimistic,
      setStatus,
      setNote,
      setApplied,
      setPosted,
      addIdea,
      removeIdea,
      setChapter,
      setWeek,
      setMoveDone,
      setCheck,
      pending,
    ]
  );

  return <StatusContext.Provider value={value}>{children}</StatusContext.Provider>;
}

function useStore(): StatusStore {
  const store = use(StatusContext);
  if (!store) {
    throw new Error("useStatus* must be used inside <StatusProvider> (mounted in the root layout)");
  }
  return store;
}

/** The status map, for merging into table rows. */
export function useStatusMap(): StatusMap {
  return useStore().statusMap;
}

/** One job's record — status, applied date and note. `null` when untouched. */
export function useStatus(id: string | null) {
  const { state } = useStore();
  return id === null ? null : (state.jobs[id] ?? null);
}

/** The three writers, plus whether one is in flight. */
export function useSetStatus() {
  const { setStatus, setNote, setApplied, pending } = useStore();
  return useMemo(
    () => ({ setStatus, setNote, setApplied, pending }),
    [setStatus, setNote, setApplied, pending]
  );
}

/** One idea's posted record — `{at}` (plus an optional hand-edited `note`),
 *  or `null` when never marked posted. */
export function usePosted(id: string | null) {
  const { state } = useStore();
  return id === null ? null : (state.posted[id] ?? null);
}

/** The whole `posted` map — for a filter predicate that needs a plain
 *  `(id) => boolean` lookup without calling a hook once per row. */
export function usePostedMap(): State["posted"] {
  return useStore().state.posted;
}

/** The single writer for `post.set`, plus whether one is in flight. */
export function useSetPosted() {
  const { setPosted, pending } = useStore();
  return useMemo(() => ({ setPosted, pending }), [setPosted, pending]);
}

/**
 * The harvest's 22 ideas plus whatever the user has added, merged and
 * ordered — see `mergeIdeas`'s own doc comment for why the merge itself is
 * pure and lives in `@/lib/social` rather than here. Reactive: a new idea
 * appears in this list the moment `addIdea` resolves, no reload needed.
 */
export function useIdeas(harvestIdeas: Idea[]): Idea[] {
  const { state } = useStore();
  return useMemo(() => mergeIdeas(harvestIdeas, state.myIdeas), [harvestIdeas, state.myIdeas]);
}

/** `idea.add` / `idea.remove`, plus whether one is in flight. */
export function useIdeaActions() {
  const { addIdea, removeIdea, pending } = useStore();
  return useMemo(() => ({ addIdea, removeIdea, pending }), [addIdea, removeIdea, pending]);
}

/** One book's posted-chapter map — `{ "3": true, "7": true }` — or `{}` if
 *  the book has never had a chapter marked. Never `undefined`: every reader
 *  needs a record to check membership against, not an optional to guard. */
export function useChapters(bookId: string): Record<string, true> {
  const { state } = useStore();
  return state.chapters[bookId] ?? EMPTY_CHAPTERS;
}
const EMPTY_CHAPTERS: Record<string, true> = {};

/** The single writer for `chapter.set`, plus whether one is in flight. */
export function useSetChapter() {
  const { setChapter, pending } = useStore();
  return useMemo(() => ({ setChapter, pending }), [setChapter, pending]);
}

/** One week's log entry, or `undefined` if neither `shipped` nor `result`
 *  has ever been set — `WeeksSchema` never stores an empty `{}`. */
export function useWeek(n: string) {
  const { state } = useStore();
  return state.weeks[n];
}

/** The single writer for `week.set`, plus whether one is in flight. */
export function useSetWeek() {
  const { setWeek, pending } = useStore();
  return useMemo(() => ({ setWeek, pending }), [setWeek, pending]);
}

/** How many weeks have `shipped: true` — "recorded", in the prototype's own
 *  wording (`social.html:1192–1194`). Counts `state.weeks` directly rather
 *  than taking the harvest's week list as an argument, since a week that was
 *  never in the harvest can't appear here regardless. */
export function useShippedCount(): number {
  const { state } = useStore();
  return Object.values(state.weeks).filter((w) => w.shipped).length;
}

/** Whether one Skill Analysis move (`M1`…`M6`) is done. Absent means `false`
 *  — `MovesSchema` never stores it, same rule `state.moves` uses everywhere. */
export function useMoveDone(id: string): boolean {
  const { state } = useStore();
  return state.moves[id] === true;
}

/** The whole `moves` map — for a summary that needs every move's done state
 *  at once (the Queue view's live totals) without calling a hook once per
 *  row, which the Rules of Hooks forbid inside a loop or `.map()`. */
export function useMovesMap(): State["moves"] {
  return useStore().state.moves;
}

/** The single writer for `move.set`, plus whether one is in flight. Read by
 *  BOTH `/skill-analysis/now` (the top-3 compact rows) and `/skill-analysis/queue`
 *  (all six) — the prototype's own `isDone`/`setDone` are used in exactly
 *  those two views and nowhere else; `viewMoves` renders no checkbox at all. */
export function useSetMoveDone() {
  const { setMoveDone, pending } = useStore();
  return useMemo(() => ({ setMoveDone, pending }), [setMoveDone, pending]);
}

/** One month's checkpoint result, keyed by the schema-safe `YYYY-MM` form —
 *  never the display label. Written by the Calendar view's Passed/Missed
 *  toggle (15c) and read by the Now view's checkpoint block (15b). */
export function useCheck(monthKey: string): "pass" | "fail" | undefined {
  const { state } = useStore();
  return state.checks[monthKey];
}

/** The single writer for `check.set`, plus whether one is in flight. */
export function useSetCheck() {
  const { setCheck, pending } = useStore();
  return useMemo(() => ({ setCheck, pending }), [setCheck, pending]);
}
