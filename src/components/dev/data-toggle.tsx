"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { DATA_MODES, type DataMode } from "@/lib/dev/worst-case";

const LABEL: Record<DataMode, string> = {
  demo: "Demo data",
  worst: "Worst case",
  empty: "Empty",
  one: "One",
  huge: "2,000 rows",
};

/** Pages whose data boundary reads `?data=`. Elsewhere the toggle hides. */
const SUPPORTED = new Set(["/", "/jobs"]);

/**
 * DEV ONLY (the layout renders it only in development). The break-ui
 * stress toggle: swaps the page's data at its server boundary through
 * `?data=`, so the selection survives a reload. Plain chrome on purpose:
 * it is not part of the design under test, and switching has no animation.
 */
export function DataToggle() {
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  if (!SUPPORTED.has(pathname)) return null;
  const current = (params.get("data") as DataMode) ?? "demo";

  const pick = (mode: DataMode) => {
    const next = new URLSearchParams(params.toString());
    if (mode === "demo") next.delete("data");
    else next.set("data", mode);
    const q = next.toString();
    router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
  };

  return (
    <div
      role="group"
      aria-label="Stress-test data"
      style={{ fontFamily: "system-ui, sans-serif" }}
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-0.5 rounded-full bg-neutral-200 p-0.5 text-xs shadow-sm"
    >
      {DATA_MODES.map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={current === m}
          onClick={() => pick(m)}
          className={
            current === m
              ? "rounded-full bg-white px-3 py-1 text-neutral-900"
              : "rounded-full px-3 py-1 text-neutral-600 hover:text-neutral-900"
          }
        >
          {LABEL[m]}
        </button>
      ))}
    </div>
  );
}
