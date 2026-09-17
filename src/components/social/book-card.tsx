"use client";

import type { Book } from "@/lib/social";
import { useChapters } from "@/lib/use-status-store";
import { ChapterGrid } from "./chapter-grid";

/**
 * One card per book, in `bk.order` order (`social.html:1132–1167`). `angle`
 * gets the prototype's own left-border treatment (`border-left:3px solid
 * var(--leg)`, `social.html:1144`) — the one place in this card that reads
 * as a callout rather than plain prose.
 */
export function BookCard({ book }: { book: Book }) {
  const posted = useChapters(book.id);
  const postedCount = Object.keys(posted).length;

  return (
    <div className="rounded-lg border p-4">
      <h4 className="text-sm font-semibold">
        <span className="text-muted-foreground mr-1.5">{book.order}.</span>
        {book.title}
      </h4>
      <p className="text-muted-foreground mt-1 text-xs">
        {book.sub ? `${book.sub} · ` : ""}
        {book.author} · {book.year} · {book.pub} · {book.years_old} years old
      </p>
      <p className="mt-2 text-sm">{book.why}</p>
      <p className="mt-2 border-l-2 pl-3 text-sm">{book.angle}</p>
      <p className="text-muted-foreground mt-2 text-xs">Look for: {book.look_for}</p>

      <ChapterGrid bookId={book.id} chapters={book.chapters} />
      <p className="text-muted-foreground mt-1.5 text-xs">
        {postedCount} of {book.chapters} posted. Chapter count is a starting guess, correct it if
        the book disagrees.
      </p>
    </div>
  );
}
