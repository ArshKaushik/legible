# Phase 1b — The pure reducer

**Depends on:** 1a · **Unlocks:** 1d
**Estimate:** 30–50K tokens · 30–45 min
**Run with:** `/model opus` · `/effort high`

## Goal

`applyPatch()` — no `fs`, no clock, no randomness. This is where every semantic bug will live, so
it is isolated and tested without touching a filesystem. The client imports the same function for
optimistic updates, so the two can never diverge.

## Build

**`src/lib/db/patch.ts`**, exporting the `Patch` union, `applyPatch()`, `setPath()`.

```ts
type Patch =
  | { kind: 'job.status';  id: string; status: JobStatus | null }
  | { kind: 'job.applied'; id: string; date: string | null }
  | { kind: 'job.note';    id: string; note: string }
  | { kind: 'move.set';    id: string; done: boolean }
  | { kind: 'check.set';   month: string; value: 'pass' | 'fail' | null }
  | { kind: 'post.set';    id: string; done: boolean }
  | { kind: 'idea.add';    id: string; title: string; why?: string; li?: string }
  | { kind: 'idea.remove'; id: string }
  | { kind: 'week.set';    week: string; shipped?: boolean; result?: string }
  | { kind: 'chapter.set'; book: string; chapter: number; posted: boolean }
  | { kind: 'import.resolve'; oldKey: string; assignTo: string[] }
```

Signature takes an injected clock so the `applied` auto-stamp is testable:

```ts
applyPatch(state, patch, ctx: { now: string; ref: (t: string) => string })
  : { next: AppState; change: Omit<ChangeRecord,'seq'|'actor'|'pid'> }
```

## Rules to encode

- **Every patch is `set`, never `toggle`.** The client computes the desired value from the state
  it rendered.
- `job.status: 'applied'` stamps `applied` from the clock, but **does not overwrite an existing
  date** (matches `analysis/jobs.html:1181`).
- `job.status: null` **deletes** the `jobs[id]` entry if nothing else survives — otherwise `{}`
  records accumulate forever. The schema's non-empty refine enforces this.
- `move.set: false` deletes the key rather than writing `false`.
- `idea.add` carries a **client-generated id**, so a retried action after a flaky response does
  not create a duplicate.

## Done means

`patch.test.ts` passes with no mocks and no filesystem:

- table test: every `Patch` kind × create / update / delete → expected `next` and `{target, from, to}`
- the `applied` stamp fires once and only once
- `move.set:false` deletes
- `idea.add` is idempotent on the same id
- `setPath` round-trips all seven containers, including depth-3 `chapters/<book>/<n>`

## Verify

```bash
pnpm exec vitest run src/lib/db/patch.test.ts
pnpm run audit        # check 29 replaces the grep below
```

The grep as originally written here returns **1**, and always will: it matches the doc comment
that explains why `Date.now` is banned. A check that fails on its own documentation is a check
you learn to ignore, so it is now **audit check 29**, which strips comments first, also rejects
`new Date`, `crypto.randomUUID` and `process.*`, and requires every import in `patch.ts` to be
`import type` — otherwise a runtime dependency drags the clock in transitively without tripping
any grep. All four violations negative-tested; a comment-only mention correctly passes.

Note `pnpm test` cannot catch a type error — vitest strips types with esbuild rather than
checking them. Two real errors in `patch.test.ts` passed 76 green tests and were caught only by
`pnpm build`. Hence the new `pnpm typecheck`.
