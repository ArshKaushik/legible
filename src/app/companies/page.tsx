import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { count, roundLabel, teamSize } from "@/lib/labels";
import { getCompanies } from "@/server/harvest";

export const metadata: Metadata = { title: "Companies" };

export default async function CompaniesPage() {
  const rows = (await getCompanies())
    .slice()
    .sort((a, b) => b.n_roles - a.n_roles || a.name.localeCompare(b.name));
  const deep = rows.filter((c) => c.tier === "deep").length;

  return (
    <div className="px-5 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Companies"
        lede={`${count(rows.length)} companies behind the board. ${count(deep)} were researched in depth (founders, funding, contact route) because they scored highest on fit. The rest carry what the job payload and the YC directory already knew.`}
      />

      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Company</TableHead>
              <TableHead className="w-16 text-right">Roles</TableHead>
              <TableHead className="hidden md:table-cell">
                What they build
              </TableHead>
              <TableHead className="hidden lg:table-cell">Stage</TableHead>
              <TableHead className="hidden lg:table-cell">Team</TableHead>
              <TableHead className="w-20">Tier</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((c) => (
              <TableRow key={c.name}>
                <TableCell className="font-medium">
                  {c.site ? (
                    <a
                      href={c.site}
                      target="_blank"
                      rel="noopener"
                      className="underline-offset-4 hover:underline"
                    >
                      {c.name}
                    </a>
                  ) : (
                    c.name
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {c.n_roles}
                </TableCell>
                <TableCell className="text-muted-foreground hidden max-w-md truncate md:table-cell">
                  {c.what ?? "—"}
                </TableCell>
                <TableCell className="text-muted-foreground hidden lg:table-cell">
                  {c.batch ?? roundLabel(c.funding?.stage) ?? "—"}
                </TableCell>
                <TableCell className="text-muted-foreground hidden tabular-nums lg:table-cell">
                  {teamSize(c.teamLabel) ?? "—"}
                </TableCell>
                <TableCell>
                  {/* "Researched" is the rare, meaningful state, so only it
                      carries any weight; "Basic" stays quiet text. Both at
                      the table's own size, like every other cell. */}
                  {c.tier === "deep" ? (
                    <span className="font-medium">Researched</span>
                  ) : (
                    <span className="text-muted-foreground">Basic</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
