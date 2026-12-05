import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button } from "@/components/ui";
import { MemberForm } from "../member-form";
import { updateMember, deleteMember } from "../actions";

export default async function MemberDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const session = await requireSession();

  const [member, tiers] = await Promise.all([
    db.member.findFirst({
      where: { id, organizationId: session.organizationId },
      include: {
        committeeRoles: {
          include: { term: true, roleDefinition: true },
          orderBy: { term: { agmNumber: "desc" } },
        },
        groups: true,
        assignedTasks: { orderBy: { createdAt: "desc" }, take: 10 },
      },
    }),
    db.membershipTierDefinition.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { rank: "asc" },
    }),
  ]);

  if (!member) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={member.name}
        description={member.jobTitle ?? undefined}
        action={
          <form action={deleteMember.bind(null, member.id)}>
            <Button variant="ghost" type="submit">
              Delete member
            </Button>
          </form>
        }
      />

      {error === "duplicate_email" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          A member with that email already exists.
        </p>
      )}

      <MemberForm
        member={member}
        tiers={tiers}
        action={updateMember.bind(null, member.id)}
        submitLabel="Save changes"
      />

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Committee history</h2>
          {member.committeeRoles.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No committee roles recorded.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {member.committeeRoles.map((r) => (
                <li key={r.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{r.roleDefinition.name}</span>
                  <Badge>AGM {r.term.agmNumber}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Groups</h2>
          {member.groups.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Not a member of any group.</p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2">
              {member.groups.map((g) => (
                <Badge key={g.id} tone="blue">
                  {g.name}
                </Badge>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Recently assigned tasks</h2>
        {member.assignedTasks.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No tasks assigned.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {member.assignedTasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">{t.title}</span>
                <Badge>{t.status.replace(/_/g, " ")}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
