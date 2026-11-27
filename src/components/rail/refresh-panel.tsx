"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { startRefreshAction } from "@/app/_actions/refresh";
import {
  STALE_AFTER_DAYS,
  ageLabel,
  daysBetween,
  progressLine,
  summaryLine,
  type RefreshStatus,
} from "@/lib/refresh";
import { cn } from "@/lib/utils";

const POLL_MS = 1500;

/**
 * Bottom of the rail: how old the job harvest is, and a button that runs
 * scripts/refresh.py. The run is detached on the server, so this panel only
 * polls /api/refresh while something is running — including a run started
 * from a terminal with `pnpm refresh`, which it picks up on mount.
 *
 * `today` comes from the server so the age label renders identically on
 * both sides of hydration, even across midnight.
 */
export function RefreshPanel({
  lastRefreshed,
  today,
  available,
}: {
  lastRefreshed: string | null;
  today: string;
  available: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<RefreshStatus>({ state: "idle" });
  const [starting, startTransition] = useTransition();
  const wasRunning = useRef(false);
  // Bumped when the button starts a run, to re-arm polling. On mount it is
  // 0, which also polls once to pick up a run started from a terminal.
  const [pollKey, setPollKey] = useState(0);

  useEffect(() => {
    if (!available) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        const res = await fetch("/api/refresh", { cache: "no-store" });
        const next = (await res.json()) as RefreshStatus;
        if (stop) return;
        setStatus(next);
        if (next.state === "running") {
          wasRunning.current = true;
          timer = setTimeout(poll, POLL_MS);
        } else if (wasRunning.current) {
          wasRunning.current = false;
          if (next.state === "done") {
            toast.success(`Jobs refreshed: ${summaryLine(next.summary)}`);
            // Every page is force-dynamic and the harvest cache keys on
            // meta.json's buildId, so this re-reads the new data.
            router.refresh();
          } else if (next.state === "failed") {
            toast.error("Job refresh failed");
          }
        }
      } catch {
        if (!stop) timer = setTimeout(poll, POLL_MS * 2);
      }
    };

    void poll();
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
  }, [available, pollKey, router]);

  const days = lastRefreshed ? daysBetween(lastRefreshed, today) : null;
  const stale = days !== null && days > STALE_AFTER_DAYS;
  const running = status.state === "running";

  const onClick = () =>
    startTransition(async () => {
      const r = await startRefreshAction();
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      wasRunning.current = true;
      setStatus({
        state: "running",
        step: 1,
        steps: 7,
        stepLabel: "Starting",
        done: null,
        of: null,
        detail: "",
        startedAt: new Date().toISOString(),
      });
      setPollKey((k) => k + 1);
    });

  const overall =
    status.state === "running"
      ? ((status.step - 1 + (status.of ? (status.done ?? 0) / status.of : 0)) / status.steps) *
        100
      : 0;

  return (
    <div className="mb-3 flex flex-col gap-2">
      <p className={cn("text-xs", stale ? "text-foreground" : "text-muted-foreground")}>
        {days === null ? "Jobs not refreshed yet" : `Jobs refreshed ${ageLabel(days)}`}
        {stale ? " · stale" : null}
      </p>

      {available ? (
        <Button
          variant="outline"
          size="lg"
          className="w-full justify-start gap-2"
          onClick={onClick}
          disabled={running || starting}
        >
          <RefreshCw className={cn("size-4", running && "animate-spin motion-reduce:animate-none")} aria-hidden />
          {running ? "Refreshing…" : "Refresh jobs"}
        </Button>
      ) : null}

      {status.state === "running" ? (
        <div className="flex flex-col gap-1" role="status" aria-live="polite">
          <div className="bg-muted h-1 overflow-hidden rounded-sm">
            {/* Scaled, not resized: a transform animates on the compositor,
                a width change re-lays-out the rail on every poll. */}
            <div
              className="bg-foreground h-full w-full origin-left transition-transform duration-300"
              style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, overall / 100))})` }}
            />
          </div>
          <p className="text-muted-foreground text-xs leading-snug tabular-nums">
            {progressLine(status)}
          </p>
          {/* What the count means when it is not obvious: a rate-limit
              wait, the pause after discovery, roles recovered so far. */}
          {status.detail ? (
            <p className="text-muted-foreground text-xs leading-snug">{status.detail}</p>
          ) : null}
          <p className="text-muted-foreground text-xs tabular-nums">
            Step {status.step} of {status.steps}
          </p>
        </div>
      ) : null}

      {status.state === "done" ? (
        <p className="text-muted-foreground text-xs leading-snug tabular-nums">
          Last run: {summaryLine(status.summary)}
        </p>
      ) : null}

      {status.state === "failed" ? (
        <p className="text-destructive text-xs leading-snug" role="alert">
          {status.interrupted ? status.error : `Refresh failed: ${status.error}`}
          {status.restored ? " The previous data was restored." : null}
        </p>
      ) : null}
    </div>
  );
}
