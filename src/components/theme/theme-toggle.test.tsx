// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "./theme-provider";
import { ThemeToggle } from "./theme-toggle";

/**
 * Bug #115: the icon and visible label were already gated on `mounted`
 * (`useIsHydrated()`), but `aria-label` was not — so it rendered the
 * RESOLVED theme even on the server, where the resolved theme is never
 * knowable (next-themes cannot read `localStorage` there). Once hydrated
 * against a real persisted theme, that ATTRIBUTE mismatched on every load
 * for anyone who had ever clicked the toggle.
 *
 * A round-trip `renderToString` + `hydrateRoot` test in jsdom does NOT
 * catch this — verified before writing this file, not assumed: jsdom gives
 * both the "server" and "client" render the SAME `window`/`localStorage`,
 * so next-themes resolves the SAME theme both times and no mismatch is
 * even possible to construct, unlike the real split (the actual server has
 * no `window` at all). Asserting on `renderToString`'s OWN output sidesteps
 * that entirely: `useIsHydrated()`'s server snapshot is unconditionally
 * `false` for ANY `renderToString` call, in any environment, by
 * construction (`useSyncExternalStore`'s `getServerSnapshot` always
 * returns `false`) — so the invariant to check is simply that the
 * server-rendered markup is generic, never resolved, regardless of what
 * theme is set.
 */

beforeEach(() => {
  // jsdom has no `matchMedia`; `ThemeProvider`'s `enableSystem` needs it.
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: false,
      media: "",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

function serverMarkup(): string {
  return renderToString(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>
  );
}

describe("ThemeToggle — server-rendered markup is generic, unconditionally", () => {
  it("with no persisted theme, uses the plain 'Theme' label", () => {
    const html = serverMarkup();
    expect(html).toContain('aria-label="Theme"');
  });

  it("with a persisted 'dark' theme, STILL uses the plain label — bug #115's exact repro", () => {
    // The bug: this used to render `aria-label="Theme: Dark. Click to
    // change."` even server-side, because `aria-label` read the resolved
    // theme directly instead of going through the same `mounted` gate the
    // icon and visible label already used.
    localStorage.setItem("theme", "dark");
    const html = serverMarkup();
    expect(html).toContain('aria-label="Theme"');
    expect(html).not.toMatch(/aria-label="Theme:/);
  });

  it("with a persisted 'light' theme, STILL uses the plain label", () => {
    localStorage.setItem("theme", "light");
    const html = serverMarkup();
    expect(html).toContain('aria-label="Theme"');
    expect(html).not.toMatch(/aria-label="Theme:/);
  });

  it("the icon and text label are ALSO generic server-side — the other two-thirds of the same guard", () => {
    localStorage.setItem("theme", "dark");
    const html = serverMarkup();
    // The unmounted state renders a bare spacer <span>, not an <svg> icon,
    // and the text label reads "Theme", not "Dark".
    expect(html).not.toContain("<svg");
    expect(html).toContain(">Theme<");
    expect(html).not.toContain(">Dark<");
  });
});
