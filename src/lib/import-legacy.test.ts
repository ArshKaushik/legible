import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  isRedundant,
  mergeExports,
  mergePending,
  monthKey,
  partitionRedundant,
  planImport,
  type ImportPlan,
  type PendingRecord,
  type RawExport,
} from "./import-legacy";
import { DEFAULT_STATE, MAX_NOTE_CHARS } from "./db/schema";
import type { State } from "./db/schema";
import type { Patch } from "./db/patch";

/**
 * The migration's decisions, tested without a disk.
 *
 * Every fixture here mirrors a shape verified in the prototypes rather than
 * one invented for the test — the `s:` key prefix (`jobs.html:1066`), the
 * `"Sep 2026"` check label (`dashboard.html:2626`), `mine` being an ARRAY
 * (`social.html:819`), chapters storing the NUMBER 1 (`social.html:1157`),
 * and `done` meaning two different things in two namespaces.
 */

const ex = (entries: Record<string, string>): RawExport => ({ page: "test", entries });
const jobKey = (legacy: string) => `arsh.jobs.v1.s:${legacy}`;

/** One legacy key with one candidate, plus a real 3-way collision group. */
const OLDKEYS = {
  "acme|senior product designer": ["greenhouse_1"],
  "brex|staff product designer": ["greenhouse_2", "greenhouse_3", "greenhouse_4"],
};

const plan = (entries: Record<string, string>, oldkeys = OLDKEYS) =>
  planImport({ exports: [ex(entries)], oldkeys });

const kinds = (patches: Patch[]) => patches.map((p) => p.kind);

describe("monthKey", () => {
  it("converts the label format the dashboard actually wrote", () => {
    expect(monthKey("Sep 2026")).toBe("2026-09");
    expect(monthKey("Jan 2027")).toBe("2027-01");
    expect(monthKey("Dec 2026")).toBe("2026-12");
  });

  it("refuses anything that is not that format, rather than guessing", () => {
    for (const bad of ["2026-09", "September 2026", "Sep 26", "sep 2026", "", "Foo 2026"]) {
      expect(monthKey(bad)).toBe(null);
    }
  });
});

describe("mergeExports", () => {
  it("merges several files, which is the normal case for file:// storage", () => {
    const { entries, conflicts } = mergeExports([
      ex({ "arsh.social.v1.log": "{}" }),
      ex({ "arsh.skillgap.v1.done": '{"M1":true}' }),
    ]);
    expect([...entries.keys()].sort()).toEqual(["arsh.skillgap.v1.done", "arsh.social.v1.log"]);
    expect(conflicts).toEqual([]);
  });

  it("treats the same key with different values as a conflict and picks NEITHER", () => {
    const { entries, conflicts } = mergeExports([
      ex({ [jobKey("acme|senior product designer")]: '{"status":"applied"}' }),
      ex({ [jobKey("acme|senior product designer")]: '{"status":"rejected"}' }),
    ]);
    // Two browsers disagreeing about your own progress is not resolvable by
    // whichever file was listed last.
    expect(entries.size).toBe(0);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].values.sort()).toEqual(['{"status":"applied"}', '{"status":"rejected"}']);
  });

  it("does not flag an identical value present in two exports", () => {
    const same = '{"status":"applied"}';
    const { entries, conflicts } = mergeExports([
      ex({ [jobKey("acme|senior product designer")]: same }),
      ex({ [jobKey("acme|senior product designer")]: same }),
    ]);
    expect(entries.size).toBe(1);
    expect(conflicts).toEqual([]);
  });
});

describe("job keys", () => {
  it("reads the `s:` prefix the phase spec omits", () => {
    const p = plan({ [jobKey("acme|senior product designer")]: '{"status":"interested"}' });
    expect(p.jobs.matched).toHaveLength(1);
    expect(p.jobs.matched[0].id).toBe("greenhouse_1");
    expect(p.unrecognised).toEqual([]);
    expect(p.patches).toEqual([
      { kind: "job.status", id: "greenhouse_1", status: "interested" },
    ]);
  });

  it("buckets a collision group as ambiguous and applies NOTHING for it", () => {
    const p = plan({ [jobKey("brex|staff product designer")]: '{"status":"applied","applied":"2026-09-01"}' });
    expect(p.jobs.ambiguous).toHaveLength(1);
    expect(p.jobs.ambiguous[0].ids).toHaveLength(3);
    expect(p.jobs.matched).toEqual([]);
    // The whole point: guessing would assign "applied" to two requisitions
    // you never applied to.
    expect(p.patches).toEqual([]);
  });

  it("buckets a key with no candidate as unmatched, and keeps the record", () => {
    const p = plan({ [jobKey("gone inc|staff designer")]: '{"status":"rejected"}' });
    expect(p.jobs.unmatched).toHaveLength(1);
    expect(p.jobs.unmatched[0].record.status).toBe("rejected");
    expect(p.patches).toEqual([]);
  });

  it("drops the empty records the old page wrote on every change, and counts them", () => {
    const p = plan({
      [jobKey("acme|senior product designer")]: "{}",
      [jobKey("brex|staff product designer")]: '{"status":"","note":""}',
    });
    expect(p.counts.emptyJobRecordsDropped).toBe(2);
    expect(p.jobs.matched).toEqual([]);
    expect(p.jobs.ambiguous).toEqual([]);
    expect(p.issues).toEqual([]);
  });

  it("orders status BEFORE applied, so the explicit date beats the auto-stamp", () => {
    const p = plan({
      [jobKey("acme|senior product designer")]: '{"status":"applied","applied":"2026-08-03"}',
    });
    // `patch.ts` auto-stamps `applied` on the transition to "applied" when
    // none exists, so the real date has to be applied second to win.
    expect(kinds(p.patches)).toEqual(["job.status", "job.applied"]);
    expect(p.patches[1]).toEqual({
      kind: "job.applied",
      id: "greenhouse_1",
      date: "2026-08-03",
    });
  });

  it('clears the auto-stamp when the old record said "applied" with no date', () => {
    const p = plan({ [jobKey("acme|senior product designer")]: '{"status":"applied"}' });
    // Otherwise the reducer would stamp TODAY — a date that was never
    // recorded. Faithful beats convenient.
    expect(p.patches).toEqual([
      { kind: "job.status", id: "greenhouse_1", status: "applied" },
      { kind: "job.applied", id: "greenhouse_1", date: null },
    ]);
    expect(p.issues.some((i) => /no date/.test(i.reason))).toBe(true);
  });

  it("reports an unknown status instead of importing it", () => {
    const p = plan({ [jobKey("acme|senior product designer")]: '{"status":"ghosted"}' });
    expect(p.patches).toEqual([]);
    expect(p.issues[0].reason).toMatch(/unknown status "ghosted"/);
  });

  it("reports a malformed applied date instead of importing it", () => {
    const p = plan({
      [jobKey("acme|senior product designer")]: '{"status":"applied","applied":"03/08/2026"}',
    });
    expect(p.issues.some((i) => /not YYYY-MM-DD/.test(i.reason))).toBe(true);
    expect(p.patches.find((x) => x.kind === "job.applied")).toEqual({
      // Falls back to the no-date path rather than importing a bad value.
      kind: "job.applied", id: "greenhouse_1", date: null,
    });
  });

  it("keeps an over-long note out of state but prints it, so it is recoverable", () => {
    const long = "x".repeat(MAX_NOTE_CHARS + 1);
    const p = plan({
      [jobKey("acme|senior product designer")]: JSON.stringify({ status: "interested", note: long }),
    });
    expect(kinds(p.patches)).toEqual(["job.status"]);
    const issue = p.issues.find((i) => /over the/.test(i.reason))!;
    expect(issue).toBeTruthy();
    // The text itself is in the report — silently truncating would put words
    // in your notes that you did not write.
    expect(issue.value).toBe(long);
  });

  it("reports an unknown field on a job record", () => {
    const p = plan({
      [jobKey("acme|senior product designer")]: '{"status":"interested","starred":true}',
    });
    expect(p.issues.some((i) => /unknown job field "starred"/.test(i.reason))).toBe(true);
    // The known half still imports.
    expect(kinds(p.patches)).toEqual(["job.status"]);
  });

  it("does not treat a corrupt value as absent", () => {
    const p = plan({ [jobKey("acme|senior product designer")]: "{not json" });
    expect(p.issues[0].reason).toMatch(/not a JSON object/);
    expect(p.issues[0].value).toBe("{not json");
    expect(p.counts.emptyJobRecordsDropped).toBe(0);
  });
});

describe("the two `done` keys, which mean different things", () => {
  it("routes skillgap `done` to moves and social `done` to posted", () => {
    const p = plan({
      "arsh.skillgap.v1.done": '{"M1":true,"M3":true}',
      "arsh.social.v1.done": '{"a7":{"at":"2026-08-12"}}',
    });
    // Keying on the bare name would merge six plan ticks into the posted-idea
    // log and lose both.
    // Keys are processed in sorted order, so skillgap precedes social —
    // deterministic, which the last test in this file pins down.
    expect(p.patches).toEqual([
      { kind: "move.set", id: "M1", done: true },
      { kind: "move.set", id: "M3", done: true },
      { kind: "post.set", id: "a7", done: true, at: "2026-08-12" },
    ]);
    expect(p.counts.moves).toBe(2);
    expect(p.counts.posted).toBe(1);
  });
});

describe("moves", () => {
  it("imports only `true`, since the old page deleted to clear", () => {
    const p = plan({ "arsh.skillgap.v1.done": '{"M1":true,"M2":false,"M3":1}' });
    expect(p.patches).toEqual([{ kind: "move.set", id: "M1", done: true }]);
    expect(p.issues).toHaveLength(2);
  });

  it("reports an id that is not M<number>", () => {
    const p = plan({ "arsh.skillgap.v1.done": '{"move1":true}' });
    expect(p.patches).toEqual([]);
    expect(p.issues[0].reason).toMatch(/is not M<number>/);
  });
});

describe("checks", () => {
  it("converts the month label to the schema's YYYY-MM", () => {
    const p = plan({ "arsh.skillgap.v1.checks": '{"Sep 2026":"pass","Oct 2026":"fail"}' });
    expect(p.patches).toEqual([
      { kind: "check.set", month: "2026-09", value: "pass" },
      { kind: "check.set", month: "2026-10", value: "fail" },
    ]);
  });

  it("reports an unparseable label and a non-pass/fail value", () => {
    const p = plan({ "arsh.skillgap.v1.checks": '{"Winter 2026":"pass","Sep 2026":"maybe"}' });
    expect(p.patches).toEqual([]);
    expect(p.issues.map((i) => i.reason).join(" ")).toMatch(/does not parse/);
    expect(p.issues.map((i) => i.reason).join(" ")).toMatch(/not pass\/fail/);
  });
});

describe("posted ideas", () => {
  it("carries the ORIGINAL date rather than stamping the import date", () => {
    const p = plan({ "arsh.social.v1.done": '{"a7":{"at":"2026-08-12"}}' });
    // The one fact that field exists to record.
    expect(p.patches).toEqual([{ kind: "post.set", id: "a7", done: true, at: "2026-08-12" }]);
  });

  it("keeps the tick but discloses an unusable date", () => {
    const p = plan({ "arsh.social.v1.done": '{"a7":{}}' });
    expect(p.patches).toEqual([{ kind: "post.set", id: "a7", done: true }]);
    expect(p.issues[0].reason).toMatch(/no usable date/);
  });

  it("reports a field the patch layer cannot carry, rather than dropping it", () => {
    // `social.html:822-824` only ever writes `{at}`, despite its own comment
    // claiming `{at, note}` — but a hand-edited store could have one.
    const p = plan({ "arsh.social.v1.done": '{"a7":{"at":"2026-08-12","note":"went well"}}' });
    expect(p.issues.some((i) => /carries "note"/.test(i.reason))).toBe(true);
    expect(p.issues.some((i) => (i.value ?? "").includes("went well"))).toBe(true);
  });
});

describe("your own ideas", () => {
  it("reads an ARRAY and carries hyphenated ids through verbatim", () => {
    const p = plan({
      "arsh.social.v1.mine": JSON.stringify([
        { id: "mine-1757980800000", title: "An idea" },
        { id: "mine_a3f", title: "Another" },
      ]),
    });
    expect(p.patches).toEqual([
      { kind: "idea.add", id: "mine-1757980800000", title: "An idea" },
      { kind: "idea.add", id: "mine_a3f", title: "Another" },
    ]);
    expect(p.counts.ideas).toBe(2);
  });

  it("does not import the constant `why` the old page wrote for every idea", () => {
    const p = plan({
      "arsh.social.v1.mine": JSON.stringify([
        {
          id: "mine-1",
          title: "An idea",
          why: "Your own. Written down before it evaporated.",
          li: "",
          pillar: "A",
          mins: 20,
          platform: ["linkedin", "x"],
        },
      ]),
    });
    // Importing boilerplate as if it were your writing is inventing data.
    expect(p.patches).toEqual([{ kind: "idea.add", id: "mine-1", title: "An idea" }]);
    expect(p.counts.ideaDefaultsDropped).toBe(3);
  });

  it("DOES import a why/li that was actually edited", () => {
    const p = plan({
      "arsh.social.v1.mine": JSON.stringify([
        { id: "mine-1", title: "An idea", why: "because it worked", li: "a real draft" },
      ]),
    });
    expect(p.patches).toEqual([
      { kind: "idea.add", id: "mine-1", title: "An idea", why: "because it worked", li: "a real draft" },
    ]);
  });

  it("reports a bad id or a missing title instead of inventing either", () => {
    const p = plan({
      "arsh.social.v1.mine": JSON.stringify([
        { id: "idea-1", title: "wrong prefix" },
        { id: "mine-2", title: "   " },
      ]),
    });
    expect(p.patches).toEqual([]);
    expect(p.issues).toHaveLength(2);
  });

  it("reports a map where an array was expected", () => {
    const p = plan({ "arsh.social.v1.mine": '{"mine-1":{"title":"x"}}' });
    expect(p.issues[0].reason).toMatch(/not an array/);
  });
});

describe("weekly log", () => {
  it("imports shipped only when true, and a non-empty result", () => {
    const p = plan({
      "arsh.social.v1.log": JSON.stringify({
        "1": { shipped: true, result: "posted it" },
        "2": { shipped: false, result: "" },
        "3": { shipped: false, result: "slipped" },
      }),
    });
    expect(p.patches).toEqual([
      { kind: "week.set", week: "1", shipped: true, result: "posted it" },
      // Week 2 carries nothing storable, so it is not a record at all.
      { kind: "week.set", week: "3", result: "slipped" },
    ]);
    expect(p.counts.weeks).toBe(2);
  });
});

describe("book chapters", () => {
  it("converts the stored number 1 into the schema's true", () => {
    const p = plan({ "arsh.social.v1.books": '{"noessel":{"1":1,"2":1}}' });
    expect(p.patches).toEqual([
      { kind: "chapter.set", book: "noessel", chapter: 1, posted: true },
      { kind: "chapter.set", book: "noessel", chapter: 2, posted: true },
    ]);
    expect(p.counts.chapters).toBe(2);
  });

  it("reports a falsy chapter and a non-numeric chapter key", () => {
    const p = plan({ "arsh.social.v1.books": '{"noessel":{"1":0,"intro":1}}' });
    expect(p.patches).toEqual([]);
    expect(p.issues).toHaveLength(2);
  });
});

describe("unrecognised keys", () => {
  it("reports a prefixed key belonging to no family, never drops it", () => {
    const p = plan({ "arsh.social.v1.somethingNew": '{"a":1}' });
    expect(p.unrecognised).toEqual([
      { key: "arsh.social.v1.somethingNew", reason: "no known key family", value: '{"a":1}' },
    ]);
    expect(p.patches).toEqual([]);
  });
});

describe("determinism", () => {
  it("produces an identical plan for identical input, regardless of key order", () => {
    const a = plan({
      "arsh.skillgap.v1.done": '{"M1":true}',
      [jobKey("acme|senior product designer")]: '{"status":"interested"}',
    });
    const b = plan({
      [jobKey("acme|senior product designer")]: '{"status":"interested"}',
      "arsh.skillgap.v1.done": '{"M1":true}',
    });
    expect(a).toEqual(b);
  });
});

describe("against the real oldkeys.json", () => {
  const oldkeys: Record<string, string[]> = JSON.parse(
    readFileSync(join(process.cwd(), "database/harvest/oldkeys.json"), "utf8")
  );

  it("the real collision groups are still there to be protected from", () => {
    const groups = Object.values(oldkeys).filter((ids) => ids.length > 1);
    // The plan measured 44 groups over 101 rows. If this ever drops to zero
    // the ambiguity handling has stopped being exercised by real data.
    expect(groups.length).toBeGreaterThan(20);
    expect(Object.keys(oldkeys).length).toBeGreaterThan(700);
  });

  it("a real collision key imports nothing and a real unique key imports cleanly", () => {
    const collided = Object.entries(oldkeys).find(([, ids]) => ids.length > 1)!;
    const unique = Object.entries(oldkeys).find(([, ids]) => ids.length === 1)!;

    const p = planImport({
      exports: [
        ex({
          [jobKey(collided[0])]: '{"status":"applied","applied":"2026-08-01"}',
          [jobKey(unique[0])]: '{"status":"interested"}',
        }),
      ],
      oldkeys,
    });

    expect(p.jobs.ambiguous.map((b) => b.legacyKey)).toEqual([collided[0]]);
    expect(p.jobs.matched.map((b) => b.id)).toEqual([unique[1][0]]);
    expect(p.patches).toEqual([
      { kind: "job.status", id: unique[1][0], status: "interested" },
    ]);
  });
});

/* ─ re-running an import ────────────────────────────────────────────────── */

describe("isRedundant", () => {
  const state: State = {
    ...DEFAULT_STATE,
    seq: 9,
    updatedAt: "2026-09-16T10:00:00.000Z",
    jobs: {
      greenhouse_1: {
        status: "applied",
        applied: "2026-08-03",
        note: "a note",
        updatedAt: "2026-09-16T10:00:00.000Z",
      },
    },
    moves: { M1: true },
    checks: { "2026-09": "pass" },
    posted: { a7: { at: "2026-08-12" } },
    myIdeas: {
      "mine-1": { title: "t", createdAt: "2026-09-16T10:00:00.000Z", order: 1 },
    },
    weeks: { "1": { shipped: true, result: "posted" } },
    chapters: { noessel: { "1": true } },
  };

  it("sees a job value the state already holds, despite updatedAt differing", () => {
    // This is the whole reason the helper exists: `writeJob` refreshes
    // `updatedAt`, so the reducer's own no-op check cannot answer this.
    expect(isRedundant(state, { kind: "job.status", id: "greenhouse_1", status: "applied" })).toBe(true);
    expect(isRedundant(state, { kind: "job.applied", id: "greenhouse_1", date: "2026-08-03" })).toBe(true);
    expect(isRedundant(state, { kind: "job.note", id: "greenhouse_1", note: "a note" })).toBe(true);
  });

  it("does NOT skip a genuine change", () => {
    expect(isRedundant(state, { kind: "job.status", id: "greenhouse_1", status: "offer" })).toBe(false);
    expect(isRedundant(state, { kind: "job.applied", id: "greenhouse_1", date: "2026-01-01" })).toBe(false);
    expect(isRedundant(state, { kind: "job.note", id: "greenhouse_1", note: "different" })).toBe(false);
    expect(isRedundant(state, { kind: "job.status", id: "greenhouse_9", status: "applied" })).toBe(false);
  });

  it("handles every other container", () => {
    expect(isRedundant(state, { kind: "move.set", id: "M1", done: true })).toBe(true);
    expect(isRedundant(state, { kind: "move.set", id: "M2", done: true })).toBe(false);
    expect(isRedundant(state, { kind: "check.set", month: "2026-09", value: "pass" })).toBe(true);
    expect(isRedundant(state, { kind: "check.set", month: "2026-09", value: "fail" })).toBe(false);
    expect(isRedundant(state, { kind: "post.set", id: "a7", done: true })).toBe(true);
    expect(isRedundant(state, { kind: "post.set", id: "b2", done: true })).toBe(false);
    expect(isRedundant(state, { kind: "idea.add", id: "mine-1", title: "t" })).toBe(true);
    expect(isRedundant(state, { kind: "idea.add", id: "mine-2", title: "t" })).toBe(false);
    expect(isRedundant(state, { kind: "week.set", week: "1", shipped: true, result: "posted" })).toBe(true);
    expect(isRedundant(state, { kind: "week.set", week: "1", result: "changed" })).toBe(false);
    expect(isRedundant(state, { kind: "chapter.set", book: "noessel", chapter: 1, posted: true })).toBe(true);
    expect(isRedundant(state, { kind: "chapter.set", book: "noessel", chapter: 2, posted: true })).toBe(false);
  });

  it("never skips an import.resolve — the choice IS the record", () => {
    expect(
      isRedundant(state, { kind: "import.resolve", oldKey: "x|y", assignTo: ["greenhouse_1"] })
    ).toBe(false);
  });

  it("does not skip a post.set whose date differs, because dates are never rewritten", () => {
    // An existing posted record keeps its own date either way, so presence is
    // the only thing left to compare — asserting otherwise would re-apply a
    // patch that provably cannot change anything.
    expect(isRedundant(state, { kind: "post.set", id: "a7", done: true, at: "2020-01-01" })).toBe(true);
  });
});

describe("partitionRedundant", () => {
  it("makes a second import of the same export a no-op", () => {
    const p = plan({ [jobKey("acme|senior product designer")]: '{"status":"interested"}' });
    const fresh = partitionRedundant(DEFAULT_STATE, p.patches);
    expect(fresh.apply).toHaveLength(1);
    expect(fresh.alreadyCurrent).toHaveLength(0);

    const after: State = {
      ...DEFAULT_STATE,
      jobs: { greenhouse_1: { status: "interested", updatedAt: "2026-09-16T10:00:00.000Z" } },
    };
    const again = partitionRedundant(after, p.patches);
    expect(again.apply).toHaveLength(0);
    expect(again.alreadyCurrent).toHaveLength(1);
  });
});


describe("--fanout-statuses", () => {
  const fanout = ["save-later", "interested", "reach-out"] as const;
  const withFanout = (entries: Record<string, string>) =>
    planImport({ exports: [ex(entries)], oldkeys: OLDKEYS, fanout });

  it("is off unless asked for — the default still asks", () => {
    const p = plan({ [jobKey("brex|staff product designer")]: '{"status":"interested"}' });
    expect(p.jobs.fannedOut).toEqual([]);
    expect(p.jobs.ambiguous).toHaveLength(1);
    expect(p.patches).toEqual([]);
  });

  it("copies a non-committal status to all three candidates", () => {
    const p = withFanout({ [jobKey("brex|staff product designer")]: '{"status":"interested"}' });
    expect(p.jobs.ambiguous).toEqual([]);
    expect(p.jobs.fannedOut).toHaveLength(1);
    expect(p.patches).toEqual([
      { kind: "job.status", id: "greenhouse_2", status: "interested" },
      { kind: "job.status", id: "greenhouse_3", status: "interested" },
      { kind: "job.status", id: "greenhouse_4", status: "interested" },
    ]);
  });

  it("still refuses a committal status even with the flag on", () => {
    const p = withFanout({ [jobKey("brex|staff product designer")]: '{"status":"applied"}' });
    // The flag opts into the safe list, not into overriding it — asserting
    // three applications you made once is the failure the flag must not have.
    expect(p.jobs.fannedOut).toEqual([]);
    expect(p.jobs.ambiguous).toHaveLength(1);
    expect(p.patches).toEqual([]);
  });

  it("refuses a safe status that carries a note or a date", () => {
    for (const extra of ['"note":"the NY one"', '"applied":"2026-08-03"']) {
      const p = withFanout({
        [jobKey("brex|staff product designer")]: `{"status":"interested",${extra}}`,
      });
      expect(p.jobs.fannedOut).toEqual([]);
      expect(p.jobs.ambiguous).toHaveLength(1);
      expect(p.patches).toEqual([]);
    }
  });

  it("honours a narrower flag than the safe list", () => {
    const entries = { [jobKey("brex|staff product designer")]: '{"status":"interested"}' };
    const p = planImport({ exports: [ex(entries)], oldkeys: OLDKEYS, fanout: ["save-later"] });
    expect(p.jobs.fannedOut).toEqual([]);
    expect(p.jobs.ambiguous).toHaveLength(1);
  });

  it("leaves unambiguous keys alone — one candidate is not a fan-out", () => {
    const p = withFanout({ [jobKey("acme|senior product designer")]: '{"status":"interested"}' });
    expect(p.jobs.fannedOut).toEqual([]);
    expect(p.jobs.matched).toHaveLength(1);
  });
});

describe("mergePending", () => {
  const bucket = (legacyKey: string, ids: string[], record: PendingRecord["record"]) => ({
    legacyKey,
    ids,
    record,
  });
  const emptyPlan = (over: Partial<ImportPlan["jobs"]> = {}): ImportPlan =>
    ({
      jobs: { matched: [], unmatched: [], ambiguous: [], fannedOut: [], ...over },
    }) as ImportPlan;

  const answered: PendingRecord = {
    kind: "ambiguous",
    oldKey: "brex|staff product designer",
    record: { status: "applied", applied: "2026-08-03" },
    candidates: ["greenhouse_2", "greenhouse_3", "greenhouse_4"],
    resolvedAt: "2026-09-16T09:00:00.000Z",
    resolvedTo: ["greenhouse_3"],
  };

  it("keeps an answer given at /import across a second import run", () => {
    const merged = mergePending({
      previous: [answered],
      plan: emptyPlan({
        ambiguous: [
          bucket("brex|staff product designer", ["greenhouse_2", "greenhouse_3", "greenhouse_4"], {
            status: "applied",
            applied: "2026-08-03",
          }),
        ],
      }),
      stamp: "2026-09-16T12:00:00.000Z",
    });
    // Without this, /import asks the same 44 questions again and the record
    // of which requisition you picked is gone.
    expect(merged).toHaveLength(1);
    expect(merged[0].resolvedAt).toBe("2026-09-16T09:00:00.000Z");
    expect(merged[0].resolvedTo).toEqual(["greenhouse_3"]);
  });

  it("leaves an unanswered item open", () => {
    const merged = mergePending({
      previous: [{ ...answered, resolvedAt: null, resolvedTo: null }],
      plan: emptyPlan({
        ambiguous: [bucket("brex|staff product designer", ["greenhouse_2"], { status: "applied" })],
      }),
      stamp: "2026-09-16T12:00:00.000Z",
    });
    expect(merged[0].resolvedAt).toBeNull();
    // The candidate list is refreshed from THIS harvest, not the old file.
    expect(merged[0].candidates).toEqual(["greenhouse_2"]);
  });

  it("records a fan-out as a resolution, stamped with this run", () => {
    const merged = mergePending({
      previous: [],
      plan: emptyPlan({
        fannedOut: [
          bucket("brex|staff product designer", ["greenhouse_2", "greenhouse_3"], {
            status: "interested",
          }),
        ],
      }),
      stamp: "2026-09-16T12:00:00.000Z",
    });
    expect(merged).toEqual([
      {
        kind: "ambiguous",
        oldKey: "brex|staff product designer",
        record: { status: "interested" },
        candidates: ["greenhouse_2", "greenhouse_3"],
        resolvedAt: "2026-09-16T12:00:00.000Z",
        resolvedTo: ["greenhouse_2", "greenhouse_3"],
      },
    ]);
  });

  it("does not refresh a fan-out stamp on a re-run", () => {
    const first = mergePending({
      previous: [],
      plan: emptyPlan({
        fannedOut: [bucket("brex|staff product designer", ["greenhouse_2"], { status: "interested" })],
      }),
      stamp: "2026-09-16T12:00:00.000Z",
    });
    const second = mergePending({
      previous: first,
      plan: emptyPlan({
        fannedOut: [bucket("brex|staff product designer", ["greenhouse_2"], { status: "interested" })],
      }),
      stamp: "2026-09-17T12:00:00.000Z",
    });
    // A timestamp that moves on every run makes a git-tracked file churn and
    // makes `resolvedAt` lie about when the decision was made.
    expect(second).toEqual(first);
  });

  it("never drops a key that has left the harvest", () => {
    const merged = mergePending({
      previous: [answered],
      plan: emptyPlan(),
      stamp: "2026-09-16T12:00:00.000Z",
    });
    expect(merged).toEqual([answered]);
  });

  it("writes an empty array when there is nothing pending and nothing before", () => {
    expect(mergePending({ previous: [], plan: emptyPlan(), stamp: "x" })).toEqual([]);
  });
});
