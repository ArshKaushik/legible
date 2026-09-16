import { useCallback, useState, type KeyboardEvent } from "react";

/**
 * Roving-tabindex row navigation for the virtualised board (phase 11a).
 *
 * Specified in the prototype's own comments and never built — `jobs.html`
 * wires exactly one keyboard interaction (`document.addEventListener(
 * "keydown", e => e.key === "Escape" && closePanel())`, `jobs.html:1758`),
 * a single global listener with no row concept at all. Everything else here
 * — arrows, `j`/`k`, Home/End, PageUp/PageDown, `/` — is new.
 *
 * The one non-obvious ordering, called out in the phase spec: the target row
 * **may not be mounted yet**, since only the viewport plus overscan exists in
 * the DOM. `scrollToIndex` first, then focus in a `requestAnimationFrame` —
 * focusing before the row exists is silently a no-op, not an error, which is
 * exactly the kind of thing that "looks like it works" from the keyboard
 * shortcuts that only move a page at a time and never actually fails on the
 * ones that jump further (`End` on 841 rows; `PageDown` near the bottom).
 *
 * Deliberately narrow: this hook owns `activeIndex` and key handling only.
 * It knows nothing about the virtualizer, the DOM, or the sheet — `moveTo`,
 * `getRowElement` and the `on*` callbacks are all injected, which is what
 * makes it testable with a mock scroll function and no real layout engine
 * (jsdom has none — see bug #81).
 */

export type RowKeyboardNavConfig = {
  /** Rows currently in the table — the FILTERED, SORTED count, not 841. */
  rowCount: number;
  /** How many rows a Page Up/Down jumps. Typically the visible row count. */
  pageSize: number;
  /** `Virtualizer.scrollToIndex`, or a narrower stand-in for tests. */
  scrollToIndex: (index: number, opts: { align: "auto" }) => void;
  /** Looks up the row's DOM node AFTER a scroll, so it can be `.focus()`ed. */
  getRowElement: (index: number) => HTMLElement | null;
  /** Enter / Space on the active row — same action as clicking it. */
  onActivate: (index: number) => void;
  /** Escape. Mirrors the prototype's one binding: close whatever is open. */
  onEscape?: () => void;
  /** `/` — jump to the search box without leaving the keyboard. */
  onFocusSearch?: () => void;
  /**
   * A new reference resets `activeIndex` to 0 — the same "a different
   * QUESTION was asked of the data" signal `resetScrollOn` already is
   * (`jobs-table.tsx`'s own doc comment), reused here rather than invented
   * twice. Omitted, the active row could point past the end of a newly
   * narrowed filter, or sit on a row that no longer means what it did.
   */
  resetOn?: unknown;
};

function clamp(n: number, min: number, max: number): number {
  return Math.min(Math.max(n, min), max);
}

export function useRowKeyboardNav({
  rowCount,
  pageSize,
  scrollToIndex,
  getRowElement,
  onActivate,
  onEscape,
  onFocusSearch,
  resetOn,
}: RowKeyboardNavConfig): {
  activeIndex: number;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
} {
  const [activeIndex, setActiveIndex] = useState(0);

  // Clamp rather than reset on every row-count change: a sort or a status
  // toggle changes `rowCount`'s upstream dependencies not at all, but a row
  // disappearing under a NARROWER filter must not leave the index pointing
  // past the new end.
  //
  // Adjusted DURING RENDER, not in an effect — React's own sanctioned
  // pattern for "state derived from a prop that changed since last render"
  // (https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-
  // state-when-a-prop-changes). An effect here would commit the STALE,
  // unclamped index first, paint it, then correct it a tick later — visible
  // as a one-frame flash of a focus ring on a row that is about to vanish.
  const [prevRowCount, setPrevRowCount] = useState(rowCount);
  if (rowCount !== prevRowCount) {
    setPrevRowCount(rowCount);
    setActiveIndex((i) => clamp(i, 0, Math.max(0, rowCount - 1)));
  }

  // Same pattern for `resetOn`, and `useState` again rather than `useRef` —
  // a ref may not be read OR written during render (a second, sharper edge
  // of the same rule: `prevRowCount` above hit the same wall first).
  // Comparing against a value initialised FROM `resetOn` itself means the
  // very first render never "resets" anything — there is nothing to reset
  // from yet.
  const [prevResetOn, setPrevResetOn] = useState(resetOn);
  if (resetOn !== prevResetOn) {
    setPrevResetOn(resetOn);
    setActiveIndex(0);
  }

  const moveTo = useCallback(
    (index: number) => {
      if (rowCount === 0) return;
      const next = clamp(index, 0, rowCount - 1);
      setActiveIndex(next);
      scrollToIndex(next, { align: "auto" });
      // The row this points at may not exist in the DOM until the scroll
      // above has been committed and rendered — see the doc comment.
      requestAnimationFrame(() => getRowElement(next)?.focus());
    },
    [rowCount, scrollToIndex, getRowElement]
  );

  const onKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>) => {
      // Enter/Space on a nested interactive element (the Company cell's
      // link) should activate THAT link, not hijack it into opening the
      // panel — the same guard `onRowClick` already applies to a mouse
      // click, on the same reasoning.
      const onInteractiveDescendant = (e.target as HTMLElement).closest("a, button") !== null;

      switch (e.key) {
        case "ArrowDown":
        case "j":
        case "J":
          e.preventDefault();
          moveTo(activeIndex + 1);
          return;
        case "ArrowUp":
        case "k":
        case "K":
          e.preventDefault();
          moveTo(activeIndex - 1);
          return;
        case "Home":
          e.preventDefault();
          moveTo(0);
          return;
        case "End":
          e.preventDefault();
          moveTo(rowCount - 1);
          return;
        case "PageDown":
          e.preventDefault();
          moveTo(activeIndex + Math.max(1, pageSize));
          return;
        case "PageUp":
          e.preventDefault();
          moveTo(activeIndex - Math.max(1, pageSize));
          return;
        case "Enter":
        case " ":
          // Nothing to activate in an empty table — `JobsView` never
          // mounts this table with zero rows (it renders `EmptyFilterState`
          // instead), but the hook is a public API and should not open a
          // panel for a row that does not exist just because a caller does.
          if (onInteractiveDescendant || rowCount === 0) return;
          e.preventDefault();
          onActivate(activeIndex);
          return;
        case "Escape":
          onEscape?.();
          return;
        case "/":
          e.preventDefault();
          onFocusSearch?.();
          return;
      }
    },
    [activeIndex, rowCount, pageSize, moveTo, onActivate, onEscape, onFocusSearch]
  );

  return { activeIndex, onKeyDown };
}
