"use client";

import { Button } from "@/components/ui/button";
import { useChapters, useSetChapter } from "@/lib/use-status-store";
import { cn } from "@/lib/utils";

/**
 * `bk.chapters` toggle buttons, wired to `chapter.set` (`patch.ts:47`,
 * already built — no schema or reducer changes here).
 *
 * The prototype's own accessible-name story was a bare `title` attribute
 * ("Chapter 3, posted") on a button whose visible text is just the number
 * (`social.html:1152–1154`) — `title` is not reliably exposed to screen
 * readers, the exact class of gap phase 13b's axe sweep found across every
 * filter select on the job board (bug #131). `aria-pressed` carries the
 * toggle state and `aria-label` carries the meaningful name ("Chapter 3",
 * not the bare "3" the visible text alone would expose), while the visible
 * label stays the bare number so 50 buttons still read as a dense grid.
 */
export function ChapterGrid({ bookId, chapters }: { bookId: string; chapters: number }) {
  const posted = useChapters(bookId);
  const { setChapter, pending } = useSetChapter();

  return (
    <div className="mt-2.5 flex flex-wrap gap-1">
      {Array.from({ length: chapters }, (_, i) => i + 1).map((n) => {
        const on = Boolean(posted[n]);
        return (
          <Button
            key={n}
            type="button"
            size="icon-sm"
            variant={on ? "default" : "outline"}
            aria-label={`Chapter ${n}, ${on ? "posted" : "not posted"}`}
            aria-pressed={on}
            disabled={pending}
            className={cn("text-xs tabular-nums", pending && "opacity-70")}
            onClick={() => setChapter(bookId, n, !on)}
          >
            {n}
          </Button>
        );
      })}
    </div>
  );
}
