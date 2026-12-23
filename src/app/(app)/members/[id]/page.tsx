import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button } from "@/components/ui";
import { QrCard } from "@/components/qr-card";
import { MemberForm } from "../member-form";
import { updateMember, deleteMember, generateMemberInvite, revokeMemberLogin } from "../actions";
import { outstandingBalance } from "@/app/(app)/dues/actions";

const INVITE_ERROR_MESSAGE: Record<string, string> = {
  invite_needs_email: "This member needs an email address on file before you can set up self-service login.",
  invite_already_active: "This member already has self-service login set up.",
};

const DUES_STATUS_TONE = { ACTIVE: "green", LAPSED: "red", CANCELLED: "slate" } as const;

function fmtMoney(n: number) {
  return n.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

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
        tier: true,
        membershipSubscription: true,
        attendanceCheckIns: {
          orderBy: { checkedInAt: "desc" },
          take: 5,
          include: { meeting: true },
        },
        _count: { select: { attendanceCheckIns: true } },
      },
    }),
    db.membershipTierDefinition.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { rank: "asc" },
    }),
  ]);

  if (!member) notFound();

  const sub = member.membershipSubscription;
  // Computed regardless of whether a subscription row exists — a receivable
  // posting (e.g. from a manually entered journal entry) still reflects a
  // real balance owed, even without an active MembershipSubscription.
  const outstanding = await outstandingBalance(session.organizationId, member.id);
  let isOverdue = false;
  if (sub) {
    const dueDate = new Date(sub.currentPeriodEnd);
    dueDate.setDate(dueDate.getDate() + sub.daysUntilDue);
    isOverdue = sub.status === "ACTIVE" && dueDate.getTime() < Date.now() && outstanding > 0;
  }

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

      <Card className="p-5">
        <QrCard kind="MEMBER" id={member.id} label={member.name} />
      </Card>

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

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Dues</h2>
            {sub && (
              <div className="flex items-center gap-2">
                <Badge tone={DUES_STATUS_TONE[sub.status]}>{sub.status}</Badge>
                {isOverdue && <Badge tone="amber">Overdue</Badge>}
              </div>
            )}
          </div>
          {!sub ? (
            <div className="mt-2 space-y-1 text-sm">
              <p className="text-slate-500">Not enrolled in a dues subscription.</p>
              {outstanding > 0 && (
                <p className="font-medium text-red-600">Rs. {fmtMoney(outstanding)} owed on the ledger</p>
              )}
            </div>
          ) : (
            <div className="mt-2 space-y-1 text-sm">
              <p className="text-slate-700">{member.tier?.name}</p>
              <p className="text-xs text-slate-500">
                {sub.currentPeriodStart.toLocaleDateString()} – {sub.currentPeriodEnd.toLocaleDateString()}
              </p>
              <p className={outstanding > 0 ? "font-medium text-red-600" : "text-slate-500"}>
                {outstanding > 0 ? `Rs. ${fmtMoney(outstanding)} outstanding` : "No balance owed"}
              </p>
            </div>
          )}
          <Link href="/dues" className="mt-3 inline-block text-sm text-brand-700">
            Go to Dues →
          </Link>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Attendance</h2>
            <Badge>{member._count.attendanceCheckIns} meeting(s)</Badge>
          </div>
          {member.attendanceCheckIns.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No meeting check-ins recorded.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {member.attendanceCheckIns.map((c) => (
                <li key={c.id} className="text-sm">
                  <p className="text-slate-700">{c.meeting.title}</p>
                  <p className="text-xs text-slate-500">
                    {c.checkedInAt.toLocaleDateString()} · {Math.round(c.distanceMeters)}m from venue
                  </p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/attendance" className="mt-3 inline-block text-sm text-brand-700">
            Go to Attendance →
          </Link>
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
