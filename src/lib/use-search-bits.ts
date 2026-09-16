"use client";

import { useEffect, useRef, useState } from "react";
import { decodeBits } from "./bitset";

/**
 * Turns a (deferred) search string into a decoded bitset, debounced,
 * cancellable, and cached — the client half of phase 6's search design.
 *
 * `q` should already be `useDeferredValue`'d by the caller. That is a
 * SEPARATE concern from this hook's own debounce: `useDeferredValue` lets
 * React finish painting the input box before starting the expensive
 * re-render this hook's state change triggers (filtering 841 rows), while
 * the 150ms timer here controls how often a NETWORK REQUEST actually goes
 * out. Collapsing them into one mechanism would either make the input feel
 * laggy (debouncing the paint) or spam the network (deferring only the
 * paint).
 */
export function useSearchBits(q: string): Uint8Array | null {
  // Only ever set from the effect's cache-hit or fetch-success paths, never
  // for the empty-query case — that is derived at render time below instead
  // of pushed through state, which is what the empty-string branch used to
  // do (`setBits(null)` as the first line of the effect). React's own
  // set-state-in-effect lint rule flags exactly that shape: a value that
  // can be computed directly from props does not need an extra render pass
  // synchronising it through state.
  const [fetchedBits, setFetchedBits] = useState<Uint8Array | null>(null);

  // A Map, not component state: caching a fetched result must not itself
  // trigger a re-render, and the cache needs to survive across renders of
  // the SAME mount without being reset by React re-running the effect.
  // Scoped to this hook instance (not `globalThis`) — a full page reload is
  // already required to pick up a `pnpm refresh`'s new `jobs`/`facets` props
  // (both are server-rendered once, not re-fetched), so a client cache that
  // resets on remount introduces no staleness beyond what already exists.
  const cache = useRef(new Map<string, string>());

  useEffect(() => {
    // No request for an empty query — every row already passes the `bits`
    // clause when it is `null`, so there is nothing to fetch. The return
    // value already handles this case below; nothing to synchronise here.
    if (q === "") return;

    const cached = cache.current.get(q);
    if (cached !== undefined) {
      setFetchedBits(decodeBits(cached));
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((res) => res.json() as Promise<{ n: number; bits: string }>)
        .then(({ bits: b64 }) => {
          cache.current.set(q, b64);
          // The PREVIOUS bits value is left untouched until this resolves —
          // no intermediate `setBits(null)` anywhere in this hook — so the
          // table never flashes empty while a request is in flight.
          setFetchedBits(decodeBits(b64));
        })
        .catch((err: unknown) => {
          // A cancelled request is not a failure; it is what "one
          // AbortController per keystroke" is FOR. Anything else is a real
          // fetch failure, and the safest fallback is to keep showing the
          // last good bitset rather than hiding every row.
          if (err instanceof DOMException && err.name === "AbortError") return;
          console.error("[legible] search request failed:", err);
        });
    }, 150);

    // Runs before the NEXT effect (i.e. on every `q` change) and on unmount.
    // Clearing the timer cancels a debounce that has not fired yet; aborting
    // the controller cancels a fetch that already has, which is the "one
    // AbortController cancelled on every new keystroke" the spec asks for —
    // both cases are the same cleanup, not two different code paths.
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);

  return q === "" ? null : fetchedBits;
}
