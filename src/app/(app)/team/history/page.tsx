import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, EmptyState } from "@/components/ui";
import { PrintButton } from "@/components/print-button";

export default async function TeamHistoryPage() {
  const session = await requireSession();

  const terms = await db.committeeTerm.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { agmNumber: "desc" },
    include: {
      roles: {
        include: { member: true, roleDefinition: true },
        orderBy: { roleDefinition: { rank: "asc" } },
      },
    },
  });

  return (
    <div>
      <PageHeader
        title="Committee History"
        description="Every AGM term's full Executive Committee and Board of Advisors, for institutional memory."
        action={<PrintButton />}
      />

      <p className="mb-4 hidden text-sm font-medium text-slate-700 print:block">
        {session.organizationName}
      </p>

      <p className="mb-4 text-sm print:hidden">
        <Link href="/team" className="text-brand-700 hover:underline">
          ← Back to current team
        </Link>
      </p>

      {terms.length === 0 ? (
        <EmptyState title="No committee terms yet" description="Terms appear here once assigned under Manage roles." />
      ) : (
        <div className="space-y-6">
          {terms.map((term) => (
            <Card key={term.id} className="p-5 print:border-0 print:shadow-none">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">AGM {term.agmNumber}</h2>
                {!term.endDate ? <Badge tone="green">Current</Badge> : <Badge>Closed</Badge>}
                <span className="text-xs text-slate-400">
                  {term.startDate.toLocaleDateString()}
                  {term.endDate ? ` – ${term.endDate.toLocaleDateString()}` : " – present"}
                </span>
              </div>
              {term.notes && <p className="mt-1 text-xs text-slate-500">{term.notes}</p>}

              {term.roles.length === 0 ? (
                <p className="mt-3 text-sm text-slate-400">No roles assigned.</p>
              ) : (
                <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {term.roles.map((r) => (
                    <li key={r.id} className="flex items-center gap-2 text-sm">
                      <Badge tone={r.roleDefinition.isPresident ? "brand" : undefined}>
                        {r.roleDefinition.name}
                      </Badge>
                      <span className="truncate text-slate-700">{r.member.name}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
