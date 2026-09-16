/**
 * Shared by `role-tab.tsx` and `company-tab.tsx` — both are dense `<dl>`
 * audit views over sparse, mostly-optional fields.
 *
 * Skips the row entirely when `value` is null, undefined, or `""` — a
 * 19-row (or company) list is worse off restating "unstated" over and over
 * than it is just not showing the row, unlike the table's cells, which show
 * an explicit "unstated" because a whole column disappearing reads as a
 * rendering bug rather than an absent fact.
 */
export function Row({ label, value }: { label: string; value: React.ReactNode }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{value}</dd>
    </>
  );
}
