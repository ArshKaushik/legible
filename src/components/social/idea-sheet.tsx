"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Row } from "@/components/jobs/dl-row";
import { count, plural, socialPlatformLabel } from "@/lib/labels";
import type { Idea, Pillar } from "@/lib/social";
import { MarkPostedButton } from "./mark-posted-button";

/**
 * `MarkPostedButton` lives in the sheet's own header, not in the `li`/`x`
 * tab bodies where the prototype drew it (`social.html:928–934`) — the same
 * fix `role-sheet.tsx` already made for the job board's status control
 * (bug #142): a control this panel exists to make easy to reach must not
 * scroll away, or disappear entirely on the `why` tab. One header control
 * for all three tabs, not a per-tab copy.
 */

const CHAR_LIMIT = { li: 3000, x: 280 } as const;

function CharCount({ text, tab }: { text: string; tab: "li" | "x" }) {
  const limit = CHAR_LIMIT[tab];
  const over = text.length > limit;
  return (
    <p className={over ? "text-destructive text-xs" : "text-muted-foreground text-xs"}>
      {plural(text.length, "character", "characters")}
      {over ? `, over the ${count(limit)} ${tab === "li" ? "LinkedIn post" : "X post"} limit` : ""}
    </p>
  );
}

/** `li`/`x` tabs: the draft text, a character count, a template warning when
 *  `idea.template`, and the status action. An empty draft renders a stated
 *  reason rather than a blank tab (`social.html:917–919`). No clipboard-copy
 *  button — the prototype deliberately says "select the text above and copy
 *  it. Nothing here posts anything for you" (`social.html:936–937`), a
 *  stated non-goal this port keeps rather than quietly adding scope back.
 *
 *  The prototype's own empty-state text is hardcoded to "No X version" —
 *  safe there only because every harvest idea's `li` is guaranteed non-empty
 *  (measured: 0 of 22) and a manually-added idea's `li`/`x` were BOTH always
 *  empty, so the LI tab could never actually hit this branch. Phase 14b's
 *  own add-idea dialog makes `li` a real optional field a user can leave
 *  blank, which the prototype's hardcoded wording would render wrong for —
 *  so this names whichever tab is actually empty. */
function DraftTab({ idea, tab }: { idea: Idea; tab: "li" | "x" }) {
  const text = tab === "li" ? idea.li : idea.x;

  if (!text) {
    return (
      <p className="text-muted-foreground text-sm">
        No {tab === "li" ? "LinkedIn" : "X"} version. This one needs the length.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {idea.template ? (
        <p className="border-l-2 pl-3 text-sm">
          <strong className="font-medium">Template. </strong>
          Square brackets are yours to fill. The shape is the point.
        </p>
      ) : null}
      <p className="bg-muted rounded-md p-3 text-sm whitespace-pre-wrap">{text}</p>
      <CharCount text={text} tab={tab} />
      <p className="text-muted-foreground text-sm">
        Select the text above and copy it. Nothing here posts anything for you.
      </p>
    </div>
  );
}

function WhyTab({ idea, pillars }: { idea: Idea; pillars: Record<string, Pillar> }) {
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1.5 text-sm">
        <Row label="Pillar" value={pillars[idea.pillar]?.name ?? idea.pillar} />
        <Row label="Effort" value={`${idea.mins} min, estimated`} />
        <Row label="Platform" value={idea.platform.map((p) => socialPlatformLabel(p) ?? p).join(", ")} />
        <Row label="Repeatable" value={idea.repeat ? "yes, run it again" : "one-off"} />
        <Row label="Sourced from" value={idea.source} />
        <Row label="Closes" value={idea.closes} />
      </dl>
      <p className="bg-card rounded-md border p-3 text-sm">{idea.why}</p>
      {idea.deident ? (
        <p className="border-l-2 pl-3 text-sm">
          <strong className="font-medium">De-identified. </strong>
          No employer, no headcount, no internal detail, no quoted objection. The insight carries
          without them.
        </p>
      ) : null}
    </div>
  );
}

export function IdeaSheet({
  idea,
  pillars,
  initialTab,
  onOpenChange,
}: {
  idea: Idea | null;
  pillars: Record<string, Pillar>;
  /** Matches the prototype's own rule at open time: `i.x || i.li ? 'li' : 'why'` (`social.html:1094`). */
  initialTab: "li" | "why";
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={idea !== null} onOpenChange={onOpenChange}>
      {/* Width as the role panel's (`role-sheet.tsx`, bug #235): the stock
          `data-[side=right]:sm:max-w-sm` beat a plain `sm:max-w-lg`, so this
          was 384px. Written with the stock variant so it replaces the cap. */}
      <SheetContent
        side="right"
        className="data-[side=right]:w-[30vw] data-[side=right]:min-w-80 data-[side=right]:sm:max-w-none"
      >
        {idea ? (
          <>
            {/* Title on its own line and the button under it, as in the role
                panel: beside the button the title was cut to ~25 characters,
                and the button ran under the close cross. `pr-8` clears it. */}
            <SheetHeader className="flex-col items-start gap-3 pr-8">
              <div className="min-w-0">
                <SheetTitle>{idea.title}</SheetTitle>
                <SheetDescription>{idea.source}</SheetDescription>
              </div>
              <MarkPostedButton id={idea.id} />
            </SheetHeader>
            <Tabs
              key={idea.id}
              defaultValue={initialTab}
              className="flex min-h-0 flex-1 flex-col px-4 pb-4"
            >
              <TabsList>
                <TabsTrigger value="li">LinkedIn</TabsTrigger>
                <TabsTrigger value="x">X</TabsTrigger>
                <TabsTrigger value="why">Why</TabsTrigger>
              </TabsList>
              <TabsContent value="li" className="min-h-0 flex-1 overflow-y-auto">
                <DraftTab idea={idea} tab="li" />
              </TabsContent>
              <TabsContent value="x" className="min-h-0 flex-1 overflow-y-auto">
                <DraftTab idea={idea} tab="x" />
              </TabsContent>
              <TabsContent value="why" className="min-h-0 flex-1 overflow-y-auto">
                <WhyTab idea={idea} pillars={pillars} />
              </TabsContent>
            </Tabs>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
