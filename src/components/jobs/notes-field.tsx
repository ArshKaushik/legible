"use client";

import { useEffect, useRef, useState } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSetStatus, useStatus } from "@/lib/use-status-store";

/**
 * The note for one role, autosaved.
 *
 * Every write is a lock acquisition and an fsync pair (1c), so saving per
 * keystroke would be wrong — hence the debounce. But a debounce alone loses
 * the last few characters when the sheet closes, which for a notes field is
 * the one unacceptable failure, so the pending draft is also flushed on
 * unmount.
 *
 * The draft is seeded from props at MOUNT and never re-synced by an effect.
 * That is deliberate twice over: an effect that pushed store changes into
 * local state would fight the person typing, and it is also the
 * `react-hooks/set-state-in-effect` pattern this project has been bitten by
 * before. Callers pass `key={job.id}` so switching rows remounts with a
 * fresh draft instead.
 */

const DEBOUNCE_MS = 800;

export function NotesField({ id }: { id: string }) {
  const record = useStatus(id);
  const { setNote } = useSetStatus();

  const saved = record?.note ?? "";
  const [draft, setDraft] = useState(saved);

  // Read inside a timeout and an unmount cleanup, where the closed-over value
  // would be whichever render created the callback. Updated in an effect, not
  // during render: `react-hooks/refs` rejects a render-phase ref write, and
  // it is right to — the value a cleanup needs is the last COMMITTED one.
  const latest = useRef({ draft, saved, setNote });
  useEffect(() => {
    latest.current = { draft, saved, setNote };
  }, [draft, saved, setNote]);

  useEffect(() => {
    if (draft === saved) return;
    const timer = setTimeout(() => latest.current.setNote(id, draft), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [draft, saved, id]);

  useEffect(() => {
    return () => {
      // Closing the sheet mid-sentence must not lose the sentence.
      const { draft: d, saved: s, setNote: save } = latest.current;
      if (d !== s) save(id, d);
    };
  }, [id]);

  const dirty = draft !== saved;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={`note-${id}`}>Notes</Label>
        <span
          className="text-muted-foreground text-xs"
          // aria-live so a screen reader hears it settle, rather than the
          // sighted-only reassurance that the note is not lost.
          aria-live="polite"
        >
          {dirty ? "saving…" : saved ? "saved" : ""}
        </span>
      </div>
      <Textarea
        id={`note-${id}`}
        value={draft}
        placeholder="Why this one, who you spoke to, what you sent…"
        onChange={(e) => setDraft(e.target.value)}
        // Blur flushes immediately rather than waiting out the debounce —
        // tabbing away reads as committing.
        onBlur={() => {
          if (draft !== saved) setNote(id, draft);
        }}
      />
    </div>
  );
}
