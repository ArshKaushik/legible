// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useJobDetail, type JobDetail } from "./use-job-detail";

/**
 * Same shape as `use-search-bits.test.tsx`'s suite: real timers, `fetch`
 * mocked at the network boundary, every state transition inside a SINGLE
 * `act(async () => {...})` call — the exact pattern phase 5b's bug report
 * (#64) traced a cross-test failure to when it was split into two.
 */

afterEach(() => cleanup());

let fetchMock: ReturnType<typeof vi.fn>;

function mockResponse(detail: JobDetail) {
  return { ok: true, json: () => Promise.resolve(detail) } as Response;
}

const DETAIL: JobDetail = {
  desc: "Full description text.",
  fitc: { role_family: 10 },
  pric: { fit: 90 },
  start: null,
  startx: null,
};

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function Probe({ jobId }: { jobId: string | null }) {
  const state = useJobDetail(jobId);
  return <span data-testid="status">{state.status}</span>;
}

describe("useJobDetail", () => {
  it("is idle and makes no request when jobId is null", async () => {
    render(<Probe jobId={null} />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fetches the right URL and transitions idle -> loading -> ready", async () => {
    fetchMock.mockResolvedValue(mockResponse(DETAIL));
    const { getByTestId } = render(<Probe jobId="greenhouse_1" />);

    expect(getByTestId("status").textContent).toBe("loading");

    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/jobs/greenhouse_1",
      expect.objectContaining({ signal: expect.anything() })
    );
    expect(getByTestId("status").textContent).toBe("ready");
  });

  it("caches by id — a second open of the same row makes no second request", async () => {
    fetchMock.mockResolvedValue(mockResponse(DETAIL));
    const { rerender } = render(<Probe jobId="greenhouse_1" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    rerender(<Probe jobId={null} />); // close
    rerender(<Probe jobId="greenhouse_1" />); // reopen the SAME row
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(fetchMock).toHaveBeenCalledTimes(1); // still one — served from cache
  });

  it("fetches again for a DIFFERENT id, not served from the first's cache", async () => {
    fetchMock.mockResolvedValue(mockResponse(DETAIL));
    const { rerender } = render(<Probe jobId="greenhouse_1" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    rerender(<Probe jobId="greenhouse_2" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/jobs/greenhouse_2",
      expect.anything()
    );
  });

  it("reports an error status on a non-ok response, without throwing", async () => {
    // The mock's own `.json()` DOES succeed here (unlike a bare object
    // literal with no json method), so this genuinely exercises the `!res.ok`
    // check rather than accidentally erroring for an unrelated reason —
    // removing that check makes this test pass with `status: "ready"`
    // instead, on a 404 body, which mutation testing is what caught.
    fetchMock.mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
      json: () => Promise.resolve({ error: "not found" }),
    } as unknown as Response);
    const { getByTestId } = render(<Probe jobId="missing_1" />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(getByTestId("status").textContent).toBe("error");
  });

  it("aborts the superseded request's OWN signal, not just avoids surfacing it as an error", async () => {
    // A weaker version of this test (asserting only `status !== "error"`)
    // cannot distinguish "cancellation handled gracefully" from "nothing
    // ever settled at all" — a cleanup that does nothing leaves both
    // requests permanently pending, which ALSO never reaches "error", and
    // would have passed the weaker assertion. Checking `signal.aborted`
    // directly is what mutation-testing showed was actually needed.
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init.signal!.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    });
    const { rerender, getByTestId } = render(<Probe jobId="a" />);
    const firstSignal = (fetchMock.mock.calls[0][1] as RequestInit).signal!;
    expect(firstSignal.aborted).toBe(false);

    rerender(<Probe jobId="b" />); // supersedes "a" before it resolves
    expect(firstSignal.aborted).toBe(true);

    await act(async () => {
      await new Promise((r) => setTimeout(r, 10));
    });
    expect(getByTestId("status").textContent).not.toBe("error");
  });

  it("returns idle immediately when jobId goes back to null, even mid-fetch", async () => {
    fetchMock.mockImplementation(() => new Promise(() => {})); // never resolves
    const { rerender, getByTestId } = render(<Probe jobId="a" />);
    expect(getByTestId("status").textContent).toBe("loading");

    rerender(<Probe jobId={null} />);
    expect(getByTestId("status").textContent).toBe("idle");
  });
});
