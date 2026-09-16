// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { STATUS_STYLE, StatusBadge } from "./status-badge";
import { STATUSES } from "@/lib/statuses";

/**
 * 13b's own fix: `VOID` used to add `opacity-70` on top of the strikethrough
 * for "no longer actionable" statuses. Axe measured what that actually did —
 * `rejected` (destructive-on-tint) dropped from an already-marginal 4.00:1
 * to 3.15:1, `dropped` (muted-foreground) from 4.34:1 to 2.71:1 — and
 * neither number was ever one of the five documented channels this file's
 * own doc comment lists. These tests lock the removal in, since a future
 * "let's dim the closed ones a bit" edit would silently reintroduce exactly
 * this.
 */

afterEach(() => cleanup());

describe("VOID never re-adds opacity", () => {
  it("carries only the strikethrough, no opacity utility", () => {
    // Regex, not `.includes("opacity")`, so `opacity-100` (the old
    // forced-colors/contrast-more overrides, also removed) can't hide here.
    for (const status of ["rejected", "dropped"] as const) {
      expect(STATUS_STYLE[status].label).not.toMatch(/opacity/);
      expect(STATUS_STYLE[status].label).toContain("line-through");
    }
  });

  it("rejected and dropped render struck through, with no opacity class on the label span", () => {
    const rejected = renderToStaticMarkup(<StatusBadge status="rejected" />);
    const dropped = renderToStaticMarkup(<StatusBadge status="dropped" />);
    for (const markup of [rejected, dropped]) {
      expect(markup).toContain("line-through");
      expect(markup).not.toMatch(/opacity-\d/);
    }
  });

  it("every OTHER status's label carries no opacity either — VOID is the only thing that ever did", () => {
    for (const s of STATUSES) {
      const markup = renderToStaticMarkup(<StatusBadge status={s.v} />);
      expect(markup).not.toMatch(/opacity-\d/);
    }
  });
});

describe("StatusBadge", () => {
  it("renders every known status without throwing, label and icon-only", () => {
    for (const s of ["none", ...STATUSES.map((x) => x.v)]) {
      expect(() => render(<StatusBadge status={s === "none" ? null : s} />)).not.toThrow();
      cleanup();
      expect(() =>
        render(<StatusBadge status={s === "none" ? null : s} showLabel={false} />)
      ).not.toThrow();
      cleanup();
    }
  });

  it("an icon-only badge keeps the label reachable via sr-only text, not just aria-label", () => {
    render(<StatusBadge status="rejected" showLabel={false} />);
    expect(screen.getByText("rejected")).toBeInTheDocument();
  });

  it("falls back to 'none' styling for an unrecognised status rather than throwing", () => {
    expect(() => render(<StatusBadge status="not-a-real-status" />)).not.toThrow();
  });
});
