"use client";

import { useEffect, useRef, useState } from "react";
import type { Fit } from "./job";

/** What `GET /api/jobs/[id]` returns — the lazy half of a job record. */
export type JobDetail = {
  desc: string | null;
  fitc: Fit;
  pric: Record<string, string | number>;
  start: string | null;
  startx: string | null;
};

export type JobDetailState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; detail: JobDetail }
  | { status: "error"; message: string };

/**
 * Fetches `/api/jobs/[id]` and caches the result by id, for as long as this
 * hook's mount lives — the second open of the same row is genuinely instant
 * from this cache, not merely fast because the browser's own HTTP cache
 * happened to still hold it (which a hard refresh or a private window would
 * defeat; this Map does not depend on that).
 *
 * `jobId: null` means the sheet is closed — no request, `status: "idle"`.
 */
export function useJobDetail(jobId: string | null): JobDetailState {
  const [state, setState] = useState<JobDetailState>({ status: "idle" });
  const cache = useRef(new Map<string, JobDetail>());

  useEffect(() => {
    if (jobId === null) return;

    const cached = cache.current.get(jobId);
    if (cached) {
      setState({ status: "ready", detail: cached });
      return;
    }

    setState({ status: "loading" });
    const controller = new AbortController();

    fetch(`/api/jobs/${encodeURIComponent(jobId)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        return (await res.json()) as JobDetail;
      })
      .then((detail) => {
        cache.current.set(jobId, detail);
        setState({ status: "ready", detail });
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setState({
          status: "error",
          message: err instanceof Error ? err.message : "failed to load",
        });
      });

    return () => controller.abort();
  }, [jobId]);

  return jobId === null ? { status: "idle" } : state;
}
