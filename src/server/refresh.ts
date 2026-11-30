import "server-only";

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { RefreshStatus } from "@/lib/refresh";

/**
 * Starts and reports on scripts/refresh.py. The script owns the run, the
 * lock and the status file; this module only spawns it and reads what it
 * writes, so `pnpm refresh` from a terminal and the rail's button are the
 * same run and each sees the other.
 */

const LEGIBLE = process.cwd();
const RUN_DIR = join(LEGIBLE, "database", "refresh");
const STATUS = join(RUN_DIR, "status.json");
const LOCK = join(RUN_DIR, "lock");
const SCRIPT = join(LEGIBLE, "scripts", "refresh.py");
/** The pipeline the script runs. Absent on any machine but the author's. */
const PIPELINE = join(LEGIBLE, "..", "jobs", "_work");

/** The button only makes sense where the scrapers exist: never on a
 *  deployment, and not on a checkout without ../jobs/_work/. */
export function refreshAvailable(): boolean {
  return !process.env.VERCEL && existsSync(PIPELINE) && existsSync(SCRIPT);
}

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
}

export async function readRefreshStatus(): Promise<RefreshStatus> {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(await readFile(STATUS, "utf8"));
  } catch {
    return { state: "idle" };
  }
  if (raw.state === "running") {
    // A run killed mid-way (machine slept, process killed) leaves "running"
    // behind forever. The lock's pid is the truth.
    const pid = typeof raw.pid === "number" ? raw.pid : -1;
    if (!existsSync(LOCK) || pid <= 0 || !alive(pid)) {
      return {
        state: "failed",
        finishedAt: null,
        error: "The last refresh stopped before finishing. Your data was not changed.",
        restored: false,
        interrupted: true,
      };
    }
    return {
      state: "running",
      step: Number(raw.step ?? 1),
      steps: Number(raw.steps ?? 7),
      stepLabel: String(raw.stepLabel ?? "Starting"),
      done: typeof raw.done === "number" ? raw.done : null,
      of: typeof raw.of === "number" ? raw.of : null,
      detail: String(raw.detail ?? ""),
      startedAt: String(raw.startedAt ?? ""),
    };
  }
  if (raw.state === "done" && raw.summary && typeof raw.summary === "object") {
    return {
      state: "done",
      finishedAt: String(raw.finishedAt ?? ""),
      summary: raw.summary as Extract<RefreshStatus, { state: "done" }>["summary"],
    };
  }
  if (raw.state === "failed") {
    return {
      state: "failed",
      finishedAt: typeof raw.finishedAt === "string" ? raw.finishedAt : null,
      error: String(raw.error ?? "Unknown error"),
      restored: raw.restored === true,
    };
  }
  return { state: "idle" };
}

export type StartResult =
  | { ok: true }
  | { ok: false; reason: "unavailable" | "running"; message: string };

/**
 * Spawns the script detached, so it outlives the request and a dev-server
 * reload. Its output goes to database/refresh/last.log. A second start while
 * one runs is refused here for a quick answer, and refused again by the
 * script's own lock if two requests race.
 */
export async function startRefresh(): Promise<StartResult> {
  if (!refreshAvailable()) {
    return {
      ok: false,
      reason: "unavailable",
      message: "The job pipeline is not on this machine.",
    };
  }
  const current = await readRefreshStatus();
  if (current.state === "running") {
    return { ok: false, reason: "running", message: "A refresh is already running." };
  }
  mkdirSync(RUN_DIR, { recursive: true });
  const out = openSync(join(RUN_DIR, "last.log"), "w");
  const child = spawn("python3", [SCRIPT], {
    cwd: LEGIBLE,
    detached: true,
    stdio: ["ignore", out, out],
  });
  let exitCode: number | null = null;
  child.on("exit", (code) => {
    exitCode = code ?? -1;
  });
  child.unref();

  // Do not answer until the script has taken its lock and written
  // "running". Returning straight after spawn let the panel's first poll
  // land before Python had started, read the PREVIOUS status, conclude
  // nothing was running and stop polling — found clicking the real button.
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (exitCode !== null) {
      return {
        ok: false,
        reason: exitCode === 3 ? "running" : "unavailable",
        message:
          exitCode === 3
            ? "A refresh is already running."
            : "The refresh could not start. See database/refresh/last.log.",
      };
    }
    try {
      const s = JSON.parse(await readFile(STATUS, "utf8"));
      if (s.state === "running" && s.pid === child.pid) return { ok: true };
    } catch {
      // not written yet
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return { ok: true };
}
