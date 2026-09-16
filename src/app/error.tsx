"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * A real error screen, not a fallback that hides the problem.
 *
 * The whole premise of the state layer is that it refuses to overwrite data it
 * cannot read. That refusal only helps if the screen you land on tells you
 * what to do next — otherwise "something went wrong" plus a Retry button
 * invites you to keep clicking until something does overwrite it.
 *
 * Next serialises server errors to an opaque `digest` in production, so the
 * message here may be generic in a production build. In `next dev` — which is
 * how Legible runs — the real message and stack come through.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const corrupt = /StateCorruptError|state at .* is unreadable/.test(
    `${error.name} ${error.message}`
  );

  return (
    <div className="px-5 py-10 md:px-8">
      <div className="max-w-prose">
        <div className="text-destructive mb-3 flex items-center gap-2">
          <AlertTriangle className="size-4" aria-hidden />
          <h1 className="text-lg font-semibold">
            {corrupt ? "Your saved progress could not be read" : "Something failed"}
          </h1>
        </div>

        {corrupt ? (
          <p className="text-muted-foreground text-sm">
            Nothing was overwritten. <code className="bg-muted rounded px-1 py-0.5 font-mono text-xs">state.json</code>{" "}
            is exactly as it was, because the app refuses to write over state it cannot parse.
          </p>
        ) : (
          <p className="text-muted-foreground text-sm">
            The page failed to render. Your saved progress is untouched — every write goes through
            a lock and an append-only log.
          </p>
        )}

        <pre className="bg-muted mt-4 overflow-x-auto rounded-md p-3 font-mono text-xs whitespace-pre-wrap">
          {error.message}
          {error.digest ? `\n\ndigest: ${error.digest}` : ""}
        </pre>

        {corrupt ? (
          <div className="mt-5">
            <h2 className="text-sm font-medium">How to recover</h2>
            <ol className="text-muted-foreground mt-2 list-decimal space-y-1.5 pl-5 text-sm">
              <li>
                Rebuild the snapshot from the append-only log, which is the real record:
                <pre className="bg-muted mt-1 rounded-md p-2 font-mono text-xs">pnpm replay</pre>
                That is a dry run. Add <code className="font-mono text-xs">-- --write</code> to apply it.
              </li>
              <li>
                Or restore the most recent snapshot from{" "}
                <code className="bg-muted rounded px-1 py-0.5 font-mono text-xs">
                  database/.backups/
                </code>{" "}
                — the last ten are kept.
              </li>
              <li>
                Then re-check everything:
                <pre className="bg-muted mt-1 rounded-md p-2 font-mono text-xs">pnpm run verify</pre>
              </li>
            </ol>
          </div>
        ) : null}

        <Button onClick={reset} variant="outline" size="sm" className="mt-6 gap-2">
          <RefreshCw className="size-3.5" aria-hidden />
          Try again
        </Button>
      </div>
    </div>
  );
}
