"use client";

import { cn } from "@/lib/utils";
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
import type { Company } from "@/lib/job";
import { CompanyTab } from "./company-tab";
import { RoleTab } from "./role-tab";
import { StatusSelect } from "./status-select";

/**
 * Stock `Sheet`, right side, split into role/company via `Tabs`. Escape,
 * the focus trap and the scrim all come from Base UI's `Dialog` underneath —
 * the prototype either hand-rolled these or skipped them entirely.
 *
 * Width: 30% of the window (the user's rule, 2026-11-26), so the panel
 * keeps the same proportion on every screen: 432px at 1440, 576px at 1920.
 * A 320px floor keeps it readable below about 1067px, where 30% would be
 * narrower than its 19-row audit view can lay out.
 *
 * Written with the stock sheet's own `data-[side=right]:` variant: the
 * earlier `sm:max-w-lg` (512px) never applied, because the stock
 * `data-[side=right]:sm:max-w-sm` is more specific, so tailwind-merge kept
 * both and the panel was 384px everywhere (bug #235). Same variant, and
 * tailwind-merge replaces the stock value instead of stacking on it.
 *
 * The shell lives here; the Role tab's 19-row audit view is `role-tab.tsx`,
 * the Company tab's is `company-tab.tsx`.
 *
 * `StatusSelect` lives HERE, in the header, not inside `RoleTab`'s own
 * scrollable body where 9b originally put it. A long description pushes it
 * off-screen the moment you scroll down to read it — the one control this
 * whole panel exists to make easy to reach stops being reachable exactly
 * when you are deep enough into the posting to want it. The header sits
 * above both tabs' `overflow-y-auto` regions and is shared by both, so the
 * control now also survives switching to the Company tab and back.
 */
export function RoleSheet({
  job,
  jobs,
  companies,
  onOpenChange,
  instant = false,
}: {
  /** `null` closes the sheet. The row's ALREADY-LOADED fields (co, t, loc,
   *  comp, fitc, pric, start, startx, …) come with it — `getJobs()` returns
   *  `jobs.json`'s rows unmodified, so only `desc` (never shipped in that
   *  file) is genuinely lazy. `role-tab.tsx` reads everything except `desc`
   *  straight off this prop, not off the async fetch. */
  job: JobWithStatus | null;
  /** The full board — `company-tab.tsx` filters this by company name to
   *  list live roles there, since `Company.n_roles` counts closed ones too. */
  jobs: JobWithStatus[];
  companies: Company[];
  onOpenChange: (open: boolean) => void;
  /** Skip the open/close animation (the panel was opened from the keyboard). */
  instant?: boolean;
}) {
  const detail = useJobDetail(job?.id ?? null);

  return (
    <Sheet open={job !== null} onOpenChange={onOpenChange}>
      {/* A 150ms fade, not the stock 40px slide over 200ms: this panel opens
          tens of times a day, so it gets the near-imperceptible version, and
          none at all when opened from the keyboard (installed
          `remove-animations` skill). The translate overrides replace the
          stock ones by variant, so only opacity is left to animate. */}
      <SheetContent
        side="right"
        className={cn(
          "data-[side=right]:w-[30vw] data-[side=right]:min-w-80 data-[side=right]:sm:max-w-none",
          "transition-opacity duration-150 ease-out",
          "data-[side=right]:data-starting-style:translate-x-0 data-[side=right]:data-ending-style:translate-x-0",
          instant && "transition-none"
        )}
      >
        {job ? (
          <>
            {/* Title on its own full-width line, the status under it: beside the
                select a long title squeezed into ~150px and ran to six lines.
                `pr-8` keeps it clear of the close button. */}
            <SheetHeader className="flex-col items-start gap-3 pr-8">
              <div className="min-w-0">
                {/* Wraps, never truncates: this is where the full title is read (break-ui #1). */}
                <SheetTitle className="leading-snug">{job.t}</SheetTitle>
                <SheetDescription>{job.co}</SheetDescription>
              </div>
              <StatusSelect id={job.id} />
            </SheetHeader>
            <Tabs defaultValue="role" className="flex min-h-0 flex-1 flex-col px-4 pb-4">
              <TabsList>
                <TabsTrigger value="role">Role</TabsTrigger>
                <TabsTrigger value="company">Company</TabsTrigger>
              </TabsList>
              <TabsContent value="role" className="min-h-0 flex-1 overflow-y-auto">
                <RoleTab job={job} detail={detail} />
              </TabsContent>
              <TabsContent value="company" className="min-h-0 flex-1 overflow-y-auto">
                <CompanyTab job={job} companies={companies} jobs={jobs} />
              </TabsContent>
            </Tabs>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
