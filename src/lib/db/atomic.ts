import { open, rename, unlink } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

/**
 * The two durable primitives. Neither knows what a `Patch` is.
 *
 * The property both exist to buy: a crash at ANY point leaves either the old
 * complete file or the new complete file, never a half-written one. The
 * prototype had the opposite property — `writeJSON` truncated in place, so a
 * crash mid-write produced invalid JSON, and the reader's
 * `try { JSON.parse } catch { return DEFAULT }` then turned that into zero
 * progress on the next read.
 */

/** Unique within a process; `pid` makes it unique across them. No randomness needed. */
let tmpSeq = 0;

/**
 * Neither primitive creates its directory, on purpose.
 *
 * `withLock` creates `database/` and every write goes through it, so the real
 * path is covered. Auto-creating here would instead mean a mistyped path
 * silently grows a directory tree and writes your progress somewhere you will
 * never look for it — a worse failure than an error.
 *
 * What is not acceptable is the raw ENOENT, which names a `.tmp` file nobody
 * asked for and says nothing about the actual cause. So the error is rewritten
 * to name the missing directory.
 */
function explainMissingDir(e: unknown, target: string, dir: string): unknown {
  if ((e as NodeJS.ErrnoException)?.code !== "ENOENT") return e;
  return Object.assign(
    new Error(
      `cannot write ${basename(target)}: the directory ${dir} does not exist. ` +
        "Writes go through withLock(), which creates it — this path did not."
    ),
    { code: "ENOENT", cause: e }
  );
}

/**
 * Replace `target`'s contents atomically.
 *
 * `rename(2)` is the only syscall that ever touches `target`. Within one
 * filesystem it is a metadata operation the kernel performs atomically, so a
 * reader sees the old inode or the new one and never a partial write.
 *
 * The tmp file MUST be in the same directory as the target, not in `os.tmpdir()`:
 * across filesystems `rename` fails with `EXDEV`, and the usual "fix" is a
 * copy, which is exactly the non-atomic write this function exists to avoid.
 *
 * Order is load-bearing — `sync()` before `rename`. Renaming first would
 * publish a filename whose data blocks are still only in the page cache, so a
 * power loss could leave the new name pointing at an empty or partial file.
 */
export async function writeFileAtomic(target: string, data: string): Promise<void> {
  const dir = dirname(target);
  const tmp = join(dir, `.${basename(target)}.${process.pid}.${tmpSeq++}.tmp`);

  try {
    // 'wx' fails if the tmp name somehow exists, rather than clobbering it.
    const fh = await open(tmp, "wx", 0o600).catch((e) => {
      throw explainMissingDir(e, target, dir);
    });
    try {
      await fh.writeFile(data, "utf8");
      await fh.sync();
    } finally {
      await fh.close();
    }
    await rename(tmp, target);
    await syncDir(dir);
  } finally {
    // After a successful rename the tmp name is gone and this is a no-op
    // ENOENT. After a failure it is the cleanup that keeps `.tmp` files from
    // accumulating in the database directory.
    await unlink(tmp).catch(() => {});
  }
}

/**
 * fsync the directory, so the rename itself survives a power loss.
 *
 * Best-effort on purpose: some platforms and filesystems refuse to open or
 * fsync a directory, and failing the whole write over a durability nicety
 * would trade a rare loss for a common one. The rename is already atomic
 * without it; this only narrows the window in which it could be forgotten.
 */
async function syncDir(dir: string): Promise<void> {
  try {
    const fh = await open(dir, "r");
    try {
      await fh.sync();
    } finally {
      await fh.close();
    }
  } catch {
    /* not supported here; the rename is still atomic */
  }
}

/**
 * The largest log line we will write in one call.
 *
 * Not arbitrary: atomicity of an append rests on it being a SINGLE `write(2)`
 * on a file opened `O_APPEND`, which the kernel performs atomically with
 * respect to the offset. Two writes could interleave with another process's.
 * `bytesWritten` is checked below for exactly that reason, and this cap keeps
 * a pathological record from getting anywhere near a short write.
 *
 * `JobRecordSchema` caps `note` at 4,000 characters, and a change record
 * carries both `from` and `to`, so an ordinary line cannot approach this.
 */
export const MAX_LOG_LINE_BYTES = 256 * 1024;

/**
 * Append one line and fsync it.
 *
 * Called BEFORE the snapshot is written, so a crash between the two leaves the
 * log ahead of `state.json` — recoverable, because every record carries its
 * whole `to` value. The reverse order would lose the record entirely.
 */
export async function appendLineDurable(target: string, line: string): Promise<void> {
  if (line.includes("\n")) {
    // One record per line is what makes the log recoverable by reading it
    // line-wise after a torn write. An embedded newline silently forks one
    // record into two, and the second one is not valid JSON.
    throw new Error("a log line cannot contain a newline");
  }

  const buf = Buffer.from(line + "\n", "utf8");
  if (buf.byteLength > MAX_LOG_LINE_BYTES) {
    throw new Error(
      `log line is ${buf.byteLength} bytes, over the ${MAX_LOG_LINE_BYTES} limit — ` +
        "refusing to write a record that may not append atomically"
    );
  }

  const fh = await open(target, "a", 0o600).catch((e) => {
    throw explainMissingDir(e, target, dirname(target));
  });
  try {
    const { bytesWritten } = await fh.write(buf, 0, buf.byteLength);
    if (bytesWritten !== buf.byteLength) {
      // A short write on a regular file is near-impossible outside ENOSPC, but
      // "near-impossible" written to an append-only log is a silently corrupt
      // record. Fail loudly instead.
      throw new Error(
        `short write: ${bytesWritten} of ${buf.byteLength} bytes to ${target}`
      );
    }
    await fh.sync();
  } finally {
    await fh.close();
  }
}
