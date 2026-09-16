// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSearchBits } from "./use-search-bits";

/**
 * Real timers, real `fetch` (mocked at the network boundary, not the hook),
 * real effects — mirrors phase 5b's `use-job-filters.test.tsx` pattern:
 * every state transition is a SINGLE `act(async () => {...})` call, never
 * two separate `act()`s for one transition, which is what produced
 * cross-test pollution in that phase (bug report #64).
 */

afterEach(() => cleanup());

let fetchMock: ReturnType<typeof vi.fn>;

function mockResponse(n: number, bitsB64: string) {
  return {
    ok: true,
    json: () => Promise.resolve({ n, bits: bitsB64 }),
  } as Response;
}

/** `Uint8Array([0b101])` -> the base64 string `/api/search` would return. */
function toBase64(bytes: number[]): string {
  return btoa(String.fromCharCode(...bytes));
}

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function Probe({ q }: { q: string }) {
  const bits = useSearchBits(q);
  return <span data-testid="popcount">{bits ? bits[0] : "null"}</span>;
}

describe("useSearchBits", () => {
  it("makes no request for an empty query, and returns null", async () => {
    render(<Probe q="" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 250));
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches after the 150ms debounce, not immediately", async () => {
    fetchMock.mockResolvedValue(mockResponse(10, toBase64([0b101])));
    render(<Probe q="figma" />);

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      await new Promise((r) => setTimeout(r, 150));
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/search?q=figma");
  });

  it("cancels the previous request's controller on a new query, not just the timer", async () => {
    fetchMock.mockResolvedValue(mockResponse(10, toBase64([0b1])));
    const { rerender } = render(<Probe q="fig" />);

    await act(async () => {
      await new Promise((r) => setTimeout(r, 160)); // let "fig"'s request fire
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const firstSignal = (fetchMock.mock.calls[0][1] as RequestInit).signal!;
    expect(firstSignal.aborted).toBe(false);

    rerender(<Probe q="figma" />); // supersede it before it resolves

    // The cleanup for "fig"'s effect runs synchronously on this re-render —
    // its controller must already be aborted, without waiting for anything.
    expect(firstSignal.aborted).toBe(true);

    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/search?q=figma");
  });

  it("keeps the previous bitset applied while a new request is in flight", async () => {
    let resolveSecond!: (r: Response) => void;
    fetchMock
      .mockResolvedValueOnce(mockResponse(10, toBase64([0b1]))) // "a" -> bit 0
      .mockImplementationOnce(
        () => new Promise<Response>((resolve) => { resolveSecond = resolve; })
      );

    const { rerender, getByTestId } = render(<Probe q="a" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });
    expect(getByTestId("popcount").textContent).toBe("1");

    rerender(<Probe q="ab" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200)); // past the debounce; fetch is now pending
    });
    // "ab"'s request is in flight (never resolved yet) — the OLD bitset from
    // "a" must still be showing, not null, not empty.
    expect(getByTestId("popcount").textContent).toBe("1");

    await act(async () => {
      resolveSecond(mockResponse(10, toBase64([0b10])));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(getByTestId("popcount").textContent).toBe("2");
  });

  it("caches a query, so retyping it makes no second request", async () => {
    fetchMock.mockResolvedValue(mockResponse(10, toBase64([0b11])));
    const { rerender } = render(<Probe q="figma" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    rerender(<Probe q="" />); // clear
    rerender(<Probe q="figma" />); // retype the same query
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });
    expect(fetchMock).toHaveBeenCalledTimes(1); // still one — served from cache
  });

  it("does not surface an aborted fetch as an error", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init.signal!.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    });

    const { rerender } = render(<Probe q="fig" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 160));
    });
    rerender(<Probe q="figma" />); // aborts "fig"'s in-flight fetch
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
