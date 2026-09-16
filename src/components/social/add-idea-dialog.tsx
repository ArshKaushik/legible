"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useIdeaActions } from "@/lib/use-status-store";

/**
 * Replaces `window.prompt()` (`social.html:1029–1041`) — a browser API with
 * no React equivalent. Scoped to exactly what `idea.add` can carry: `title`
 * (required), optional `why`/`li`. No pillar/minutes/platform controls —
 * the schema's own comment (`schema.ts:132–135`) says those are a constant
 * render-time default for every hand-added idea, not persisted fields, so
 * there is nothing per-idea to collect for them.
 */
export function AddIdeaDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { addIdea, pending } = useIdeaActions();
  const [title, setTitle] = useState("");
  const [why, setWhy] = useState("");
  const [li, setLi] = useState("");
  const titleId = useId();
  const whyId = useId();
  const liId = useId();

  const reset = () => {
    setTitle("");
    setWhy("");
    setLi("");
  };

  const submit = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    addIdea(trimmed, why.trim() || undefined, li.trim() || undefined);
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Your own idea</DialogTitle>
          <DialogDescription>
            It gets the same filters and the same panel as every other idea.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor={titleId}>Title</Label>
            <Input
              id={titleId}
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="One line."
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={whyId}>Why (optional)</Label>
            <Textarea
              id={whyId}
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="Why this is worth posting."
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={liId}>LinkedIn draft (optional)</Label>
            <Textarea
              id={liId}
              value={li}
              onChange={(e) => setLi(e.target.value)}
              placeholder="The post itself, if you already have a draft."
            />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" disabled={!title.trim() || pending} onClick={submit}>
            Add idea
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
