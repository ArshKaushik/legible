"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, ExternalLink, Inbox } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { StatusBadge } from "@/components/status-badge";
import { applyStatePatches } from "@/app/_actions/state";
import { markPendingResolved } from "@/app/_actions/import";
import { canFanOut, resolutionPatches, type Choice, type PendingItem } from "@/lib/import-resolve";
import type { Candidate } from "@/app/import/page";
import {
  count,
  liveLabel,
  longDate,
  noun,
  plural,
  stalenessLabel,
  workplaceLabel,
} from "@/lib/labels";
import { STATUSES, UNTOUCHED_LABEL } from "@/lib/statuses";

/**
 * One question per unplaceable record, with everything needed to answer it.
 *
 * Nothing here decides anything on your behalf. The old record is shown
 * verbatim — status, date and the full note, untruncated — because the note
 * is usually the only thing that identifies which requisition you meant.
 *
 * Writes go through `applyStatePatches` with the actor set to `"import"`, so
 * the resolution lands in `changes.jsonl` as part of the migration rather
 * than looking like something you clicked on the board months later. The
 * pending file is stamped only AFTER the patches land, so a failure leaves
 * the question open rather than losing the answer.
 */
export function ImportView({
  items,
  candidates,
  unreadable,
}: {
  items: PendingItem[];
  candidates: Record<string, Candidate>;
  unreadable: string | null;
}) {
  const [resolved, setResolved] = useState<Record<string, string[]>>({});
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  if (unreadable === "no-file") {
    return (
      <Empty className="min-h-[50vh] border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Inbox />
          </EmptyMedia>
          <EmptyTitle>Nothing imported yet</EmptyTitle>
          <EmptyDescription className="text-sm/relaxed">
            Run the export snippet in the old pages, then{" "}
            <code className="sm:whitespace-nowrap">pnpm import:legacy --write ~/Downloads/ls-export-*.json</code>. Anything
            it cannot place with certainty shows up here.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {/* A link styled as a button, as in pipeline-view (bug #203). */}
          <Link href="/method" className={buttonVariants({ variant: "outline", size: "sm" })}>
            How the data was built
          </Link>
        </EmptyContent>
      </Empty>
    );
  }
  if (unreadable) {
    return <p className="text-destructive text-sm">{unreadable}</p>;
  }

  const open = items.filter((i) => i.resolvedAt === null && resolved[i.oldKey] === undefined);
  const done = items.length - open.length;

  function choose(item: PendingItem, choice: Choice) {
    startTransition(async () => {
      let patches;
      try {
        patches = resolutionPatches(item, choice);
      } catch (e) {
        // `resolutionPatches` refuses a fan-out that would assert something
        // untrue. That is a bug if it ever reaches here, so it is loud.
        toast.error((e as Error).message);
        return;
      }

      const result = await applyStatePatches(patches, "import");
      if (!result.ok) {
        toast.error(result.message, { description: result.issues?.join("\n") });
        return;
      }
      // Only now — a stamped pending entry with no state behind it would be
      // a record that lies about what happened.
      const stamped = await markPendingResolved({
        oldKey: item.oldKey,
        assignTo: choice.type === "one" ? [choice.id] : choice.type === "all" ? item.candidates : [],
      });
      if (!stamped.ok) {
        toast.error(stamped.message, {
          description: "The statuses were saved; this item may be offered again.",
        });
        return;
      }
      setResolved((r) => ({
        ...r,
        [item.oldKey]: choice.type === "one" ? [choice.id] : choice.type === "all" ? item.candidates : [],
      }));
      // The rail's "N still need a home" banner is read once, in the root
      // layout, because that layout never re-renders on a normal <Link>
      // navigation. Everywhere else in this app avoids exactly this call —
      // status toggles happen constantly and re-fetching would re-ship the
      // whole jobs table — but a resolution here happens at most a few dozen
      // times ever, so the cost is a rerun of a layout that reads two small
      // JSON files, and the banner disappearing without a manual reload is
      // worth it.
      router.refresh();
    });
  }

  if (open.length === 0) {
    return (
      <Empty className="min-h-[50vh] border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CheckCircle2 />
          </EmptyMedia>
          <EmptyTitle>Everything is placed</EmptyTitle>
          <EmptyDescription className="text-sm/relaxed">
            {done === 0
              ? "The import had nothing it could not place."
              : `The ${plural(done, "record", "records")} the import could not place ${noun(done, "has", "have")} been resolved. The file keeps them, with what you chose and when.`}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {/* A link styled as a button, as in pipeline-view (bug #203). */}
          <Link href="/jobs" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Open the board
          </Link>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    // Capped, unlike the tables on /jobs and /pipeline. Those are full-width
    // because sized columns are what makes them scannable; these rows pair a
    // short label ("New York, New York") with a button, and at 1440px the
    // pair ends up 900px apart with nothing in between.
    <div className="flex max-w-5xl flex-col gap-6">
      <p className="text-muted-foreground text-sm">
        {count(open.length)} of {count(items.length)} still to place
        {done > 0 ? ` · ${count(done)} already resolved` : ""}
      </p>

      {open.map((item) => (
        <Item
          key={item.oldKey}
          item={item}
          candidates={candidates}
          pending={pending}
          onChoose={(choice) => choose(item, choice)}
        />
      ))}
    </div>
  );
}

function Item({
  item,
  candidates,
  pending,
  onChoose,
}: {
  item: PendingItem;
  candidates: Record<string, Candidate>;
  pending: boolean;
  onChoose: (choice: Choice) => void;
}) {
  const fanOut = canFanOut(item.record);
  const rows = item.candidates.map((id) => candidates[id]).filter(Boolean);

  return (
    <section className="rounded-md border" aria-labelledby={`item-${item.oldKey}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b px-4 py-3">
        <h2 id={`item-${item.oldKey}`} className="font-mono text-sm">
          {item.oldKey}
        </h2>
        <Badge variant={item.kind === "ambiguous" ? "secondary" : "outline"}>
          {item.kind === "ambiguous"
            ? `${item.candidates.length} candidates`
            : "No longer in the harvest"}
        </Badge>
      </div>

      {/* The old record, verbatim. The note is NOT truncated — it is usually
          the only thing that says which requisition you meant. */}
      <div className="bg-muted/40 flex flex-col gap-2 border-b px-4 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-muted-foreground text-xs">What you recorded</span>
          <StatusBadge status={item.record.status ?? null} />
          {item.record.applied ? (
            <span className="tabular-nums">Applied {longDate(item.record.applied)}</span>
          ) : null}
        </div>
        {item.record.note ? (
          <p className="max-w-prose whitespace-pre-wrap">{item.record.note}</p>
        ) : (
          <p className="text-muted-foreground text-xs">No note</p>
        )}
      </div>

      {item.kind === "unmatched" ? (
        <div className="flex flex-col gap-3 px-4 py-3">
          <p className="text-muted-foreground max-w-prose text-sm">
            This requisition is not in the current harvest — it was probably taken down. There
            is nothing to attach the record to, so the only honest options are to leave it here
            as a record or to discard it deliberately.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={pending} onClick={() => onChoose({ type: "discard" })}>
              Discard, and log that I did
            </Button>
          </div>
        </div>
      ) : (
        <>
          <ul className="divide-y">
            {rows.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{c.loc ?? "Location not stated"}</span>
                    {c.workplace ? (
                      <span className="text-muted-foreground text-xs">{workplaceLabel(c.workplace)}</span>
                    ) : null}
                    {c.live !== "live" ? (
                      <Badge variant="outline" className="text-xs">
                        {liveLabel(c.live)}
                      </Badge>
                    ) : null}
                  </div>
                  <div className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="tabular-nums">
                      {c.postedISO ? `Posted ${longDate(c.postedISO)}` : "Posted date unknown"}
                      {c.days != null ? ` · ${c.days}d${c.stale ? `, ${stalenessLabel(c.stale)}` : ""}` : ""}
                    </span>
                    <span className="font-mono">{c.id}</span>
                    {c.url ? (
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noopener"
                        className="inline-flex items-center gap-1 underline-offset-2 hover:underline"
                      >
                        posting
                        <ExternalLink className="size-3" aria-hidden />
                      </a>
                    ) : null}
                  </div>
                </div>
                <Button size="sm" disabled={pending} onClick={() => onChoose({ type: "one", id: c.id })}>
                  This one
                </Button>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-2 border-t px-4 py-3">
            <Button
              size="sm"
              variant="outline"
              disabled={pending || !fanOut}
              onClick={() => onChoose({ type: "all" })}
              title={
                fanOut
                  ? `Copy this to all ${item.candidates.length}`
                  : "Only a status with no note and no applied date can go to several requisitions — the rest are facts about one of them"
              }
            >
              All {item.candidates.length} of them
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => onChoose({ type: "discard" })}>
              None, discard
            </Button>
            <span className="text-muted-foreground ml-auto text-xs">
              or leave it — skipping keeps the question open
            </span>
          </div>
          {!fanOut ? (
            <p className="text-muted-foreground border-t px-4 pb-3 pt-2 text-xs">
              “All of them” is off here:{" "}
              {item.record.applied || item.record.note
                ? "this record carries a date or a note, which are facts about one requisition."
                : `“${STATUSES.find((s) => s.v === item.record.status)?.label ?? UNTOUCHED_LABEL.toLowerCase()}” is a claim about one requisition, not several.`}
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
