"use client";

import { Button } from "@/components/ui/button";
import { usePosted, useSetPosted } from "@/lib/use-status-store";
import { cn } from "@/lib/utils";

export function MarkPostedButton({ id, className }: { id: string; className?: string }) {
  const posted = usePosted(id);
  const { setPosted, pending } = useSetPosted();

  return (
    <Button
      type="button"
      size="sm"
      variant={posted ? "secondary" : "outline"}
      disabled={pending}
      className={cn(pending && "opacity-70", className)}
      onClick={() => setPosted(id, !posted)}
    >
      {posted ? "posted" : "mark as posted"}
    </Button>
  );
}
