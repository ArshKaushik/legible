"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useJobDetail } from "@/lib/use-job-detail";
import type { JobRow } from "@/lib/job";

/**
 * Stock `Sheet`, right side, split into role/company via `Tabs`. Escape,
 * the focus trap and the scrim all come from Base UI's `Dialog` underneath —
 * the prototype either hand-rolled these or skipped them entirely.
 *
 * `sm:max-w-lg` (32rem / 512px) rather than reviving the old system's
 * `w-panel` (520px): that token was deliberately deleted in the shadcn
 * migration ("declared but never applied anywhere... deleted rather than
 * migrated" — see phase 0's migration notes), and `globals.css` documents
 * `--spacing-rail` as the ONLY surviving layout token. Bringing back a
 * second bespoke value now would undo that on the strength of one phase
 * spec that predates the migration and was not updated after it. `max-w-lg`
 * is Tailwind's own scale, eight pixels off the original figure.
 *
 * Only the SHELL lives here — the role/company tab content (8b/8c) is
 * intentionally minimal for now, enough to prove the fetch, cache and
 * skeleton mechanics end to end.
 */
export function RoleSheet({
  job,
  onOpenChange,
}: {
  /** `null` closes the sheet. The row's ALREADY-LOADED fields (co, t, loc,
   *  comp, …) come with it — only `desc`/`fitc`/`pric`/`start`/`startx` are
   *  lazy, so the title renders instantly while those five fields load. */
  job: JobRow | null;
  onOpenChange: (open: boolean) => void;
}) {
  const detail = useJobDetail(job?.id ?? null);

  return (
    <Sheet open={job !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-3/4 sm:max-w-lg">
        {job ? (
          <>
            <SheetHeader>
              <SheetTitle className="truncate">{job.t}</SheetTitle>
              <SheetDescription>{job.co}</SheetDescription>
            </SheetHeader>
            <Tabs defaultValue="role" className="flex min-h-0 flex-1 flex-col px-4 pb-4">
              <TabsList>
                <TabsTrigger value="role">Role</TabsTrigger>
                <TabsTrigger value="company">Company</TabsTrigger>
              </TabsList>
              <TabsContent value="role" className="min-h-0 flex-1 overflow-y-auto">
                {detail.status === "loading" || detail.status === "idle" ? (
                  // The description's real measure, not a spinner — a
                  // spinner tells you nothing about how much is coming;
                  // several lines at reading width does.
                  <div className="flex flex-col gap-2 pt-3">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                ) : detail.status === "error" ? (
                  <p className="text-destructive pt-3 text-sm">
                    Could not load the description: {detail.message}
                  </p>
                ) : (
                  <p className="text-foreground pt-3 text-sm whitespace-pre-wrap">
                    {detail.detail.desc ?? "No description on file."}
                  </p>
                )}
              </TabsContent>
              <TabsContent value="company" className="min-h-0 flex-1 overflow-y-auto pt-3">
                <p className="text-muted-foreground text-sm">{job.co}</p>
              </TabsContent>
            </Tabs>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
