/** Same treatment as the prototype's `.warn` block: a lead-in `<strong>` and
 *  a plain paragraph, not an ARIA `alert` — this is static page content
 *  present on load, not a dynamically injected message, and `role="alert"`
 *  is for the latter. Shared by every `/social` view that carries one of
 *  these callouts, so the accessibility reasoning lives in one place. */
export function Caveat({ lead, children }: { lead: string; children: React.ReactNode }) {
  return (
    <div className="border-l-2 pl-3 text-sm">
      <strong className="font-medium">{lead} </strong>
      {children}
    </div>
  );
}
