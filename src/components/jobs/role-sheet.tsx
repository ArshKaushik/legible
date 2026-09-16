"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useJobDetail } from "@/lib/use-job-detail";
import type { JobWithStatus } from "@/lib/columns";
import { RoleTab } from "./role-tab";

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
 * The shell lives here; the Role tab's 19-row audit view is `role-tab.tsx`,
 * the Company tab (8c) is still a stub.
 */
export function RoleSheet({
  job,
  onOpenChange,
}: {
  /** `null` closes the sheet. The row's ALREADY-LOADED fields (co, t, loc,
   *  comp, fitc, pric, start, startx, …) come with it — `getJobs()` returns
   *  `jobs.json`'s rows unmodified, so only `desc` (never shipped in that
   *  file) is genuinely lazy. `role-tab.tsx` reads everything except `desc`
   *  straight off this prop, not off the async fetch. */
  job: JobWithStatus | null;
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
                <RoleTab job={job} detail={detail} />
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
