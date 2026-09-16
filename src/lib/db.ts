/**
 * The public surface of the state layer. Re-exports only.
 *
 * SERVER ONLY, enforced rather than documented.
 *
 * `state.ts` and `changes.ts` reach `node:fs`, and `paths.ts` reads
 * `process.cwd()` at module scope. Measured, though: a client component
 * importing this still BUILDS — Turbopack tree-shakes the unreachable half —
 * so the boundary was advisory, and an advisory boundary in a barrel is one
 * refactor away from shipping `fs` to the browser with no error anywhere.
 *
 * `server-only` turns that into a build failure at the import site, which is
 * the only version of this rule that survives someone (me, later) not having
 * read this comment.
 *
 * A client that wants the reducer imports `@/lib/db/patch` directly. That
 * module has no runtime imports at all — only `import type` — which is why it
 * was built that way in 1b: both sides run the identical reducer, so an
 * optimistic update and the persisted result cannot drift.
 */
import "server-only";

export { applyPatches, checkIntegrity, readState, replay, resetMemo } from "./db/state";
export { buildRef, maxSeq, readChanges } from "./db/changes";
export { HarvestUnavailableError, LockTimeoutError, StateCorruptError } from "./db/errors";
export { CURRENT_VERSION, DEFAULT_STATE, StateSchema } from "./db/schema";

export type { Actor, ChangeRecord } from "./db/changes";
export type { Patch, PatchKind } from "./db/patch";
export type { JobRecord, State } from "./db/schema";
export type { IntegrityResult } from "./db/state";
