import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button } from "@/components/ui";
import { MemberForm } from "../member-form";
import { updateMember, deleteMember, generateMemberInvite, revokeMemberLogin } from "../actions";

const INVITE_ERROR_MESSAGE: Record<string, string> = {
  invite_needs_email: "This member needs an email address on file before you can set up self-service login.",
  invite_already_active: "This member already has self-service login set up.",
};

export default async function MemberDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; invite?: string; notice?: string }>;
}) {
  const { id } = await params;
  const { error, invite, notice } = await searchParams;
  const session = await requireSession();
  const isAdmin = session.role === "ADMIN" || session.role === "SUPER_ADMIN";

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
        login: true,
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
      {error && INVITE_ERROR_MESSAGE[error] && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{INVITE_ERROR_MESSAGE[error]}</p>
      )}
      {notice === "login_revoked" && (
        <p className="rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">
          Self-service login removed. They&apos;ll need a new invite link to log in again.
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

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Self-service login</h2>
        <p className="mt-1 text-xs text-slate-500">
          Lets this member log in on their own to view their contact details and dues status — never the staff app.
        </p>

        {invite && (
          <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-800">
            <p className="font-medium">Share this link with {member.name} — it won&apos;t be shown again:</p>
            <code className="mt-2 block overflow-x-auto rounded bg-white px-2 py-1.5 text-xs text-slate-800">
              /invite/{invite}
            </code>
            <p className="mt-2 text-xs text-amber-700">
              Add your site&apos;s address in front (e.g. https://your-domain/invite/{invite}). Valid for 7 days, one-time use.
            </p>
          </div>
        )}

        <div className="mt-3 flex items-center gap-3">
          {member.login ? (
            <>
              <Badge tone="green">Active — {member.login.email}</Badge>
              {isAdmin && (
                <form action={revokeMemberLogin.bind(null, member.id)}>
                  <Button variant="ghost" type="submit">
                    Remove login
                  </Button>
                </form>
              )}
            </>
          ) : (
            <>
              <Badge tone="slate">Not set up</Badge>
              {isAdmin && (
                <form action={generateMemberInvite.bind(null, member.id)}>
                  <Button variant="secondary" type="submit">
                    Generate invite link
                  </Button>
                </form>
              )}
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
