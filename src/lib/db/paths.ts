import { join } from "node:path";

/**
 * The only module that knows the on-disk layout.
 *
 * Everything else asks for a path by name, so moving `database/` is one edit
 * here rather than a grep. The split between `harvest/` and its siblings is
 * load-bearing and not cosmetic: `harvest/` is machine-generated, disposable
 * and gitignored, while `state.json` and `changes.jsonl` are the only files
 * in the product that cannot be regenerated from anything. Keeping them in
 * separate directories is what makes it structurally impossible for a
 * re-harvest to clobber recorded progress.
 */
export type DbPaths = {
  /** `database/` — the root. */
  DB_DIR: string;
  /** Machine-generated harvest output. Disposable, rebuildable, gitignored. */
  HARVEST_DIR: string;
  /** The snapshot. Only ever mutated by `rename`. */
  STATE_PATH: string;
  /** Append-only log. The real database; the snapshot is a cache of it. */
  CHANGES_PATH: string;
  /** `O_EXCL` lockfile, so a second process cannot interleave writes. */
  LOCK_PATH: string;
  /** Rotating snapshot backups, 10 deep. */
  BACKUP_DIR: string;
  /** Legacy keys the import could not resolve to exactly one job. */
  IMPORT_PENDING_PATH: string;
};

/**
 * Pure: given a database directory, name every file under it.
 *
 * Exported so a test can address a tmpdir explicitly rather than mutating
 * `process.env` and hoping module-eval order cooperates.
 */
export function makePaths(dbDir: string): DbPaths {
  return {
    DB_DIR: dbDir,
    HARVEST_DIR: join(dbDir, "harvest"),
    STATE_PATH: join(dbDir, "state.json"),
    CHANGES_PATH: join(dbDir, "changes.jsonl"),
    LOCK_PATH: join(dbDir, ".state.lock"),
    BACKUP_DIR: join(dbDir, ".backups"),
    IMPORT_PENDING_PATH: join(dbDir, "import-pending.json"),
  };
}

/**
 * `DB_DIR` is read ONCE, at module evaluation. A test that wants a tmpdir must
 * therefore set it before this module is first imported (vitest `env` in the
 * config, or `vi.resetModules()` after assigning) — or, more simply, call
 * `makePaths()` directly and skip the env entirely.
 *
 * It is deliberately not re-read per access: a path constant that can change
 * between two calls inside one write would let the lock and the file it guards
 * drift apart, which is the one failure a lock exists to prevent.
 */
export const PATHS: DbPaths = makePaths(
  process.env.DB_DIR ?? join(process.cwd(), "database")
);

export const {
  DB_DIR,
  HARVEST_DIR,
  STATE_PATH,
  CHANGES_PATH,
  LOCK_PATH,
  BACKUP_DIR,
  IMPORT_PENDING_PATH,
} = PATHS;
