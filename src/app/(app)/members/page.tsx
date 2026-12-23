import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, EmptyState } from "@/components/ui";

const STATUS_TONE = { ACTIVE: "green", LAPSED: "red", PENDING: "amber" } as const;

export default async function MembersPage() {
  const session = await requireSession();
  const members = await db.member.findMany({
    where: { organizationId: session.organizationId },
    include: { tier: true },
    orderBy: { name: "asc" },
  });

  return (
    <div>
      <PageHeader
        title="Members"
        description={`${members.length} member${members.length === 1 ? "" : "s"} in the directory`}
        action={
          <div className="flex gap-2">
            <a href="/members/export">
              <Button variant="secondary">Export CSV</Button>
            </a>
            <Link href="/members/import">
              <Button variant="secondary">Import CSV</Button>
            </Link>
            <Link href="/members/new">
              <Button>+ Add member</Button>
            </Link>
          </div>
        }
      />

      {members.length === 0 ? (
        <EmptyState
          title="No members yet"
          description="Add the first member to start the directory."
        />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Job title</th>
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/members/${m.id}`} className="font-medium text-brand-700">
                      {m.name}
                    </Link>
                    {m.email && <p className="text-xs text-slate-500">{m.email}</p>}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{m.jobTitle ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Badge tone="brand">{m.tier.name}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={STATUS_TONE[m.status]}>{m.status}</Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {m.joinedAt.toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
