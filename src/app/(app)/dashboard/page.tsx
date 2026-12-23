import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { Card, Badge } from "@/components/ui";
import { overdueDuesSummary } from "@/app/(app)/dues/actions";

function fmt(n: number) {
  return n.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const QR_PATH: Record<string, (id: string) => string> = {
  MEMBER: (id) => `/members/${id}`,
  EVENT: (id) => `/events/${id}`,
  GROUP: (id) => `/groups/${id}`,
  MEETING: (id) => `/attendance/${id}`,
  PROJECT: (id) => `/projects/${id}`,
};

const QR_NOUN: Record<string, string> = {
  MEMBER: "member profile",
  EVENT: "event",
  GROUP: "group",
  MEETING: "meeting",
  PROJECT: "project",
};

export default async function DashboardPage() {
  const session = await requireSession();
  const orgId = session.organizationId;

  const [
    memberCount,
    activeCount,
    groupCount,
    openTaskCount,
    upcomingEvents,
    accountSums,
    overdue,
    overdueTaskCount,
    overdueTasks,
    pendingExpenses,
    announcements,
    recentQrScans,
  ] = await Promise.all([
    db.member.count({ where: { organizationId: orgId } }),
    db.member.count({ where: { organizationId: orgId, status: "ACTIVE" } }),
    db.group.count({ where: { organizationId: orgId } }),
    db.task.count({ where: { organizationId: orgId, status: { not: "DONE" } } }),
    db.event.findMany({
      where: { organizationId: orgId, eventDate: { gte: new Date() } },
      orderBy: { eventDate: "asc" },
      take: 3,
    }),
    db.posting.groupBy({
      by: ["accountId"],
      _sum: { amount: true },
      where: { organizationId: orgId, account: { code: { startsWith: "Assets:Receivable" } } },
    }),
    overdueDuesSummary(orgId),
    db.task.count({ where: { organizationId: orgId, status: { not: "DONE" }, dueDate: { lt: new Date() } } }),
    db.task.findMany({
      where: { organizationId: orgId, status: { not: "DONE" }, dueDate: { lt: new Date() } },
      orderBy: { dueDate: "asc" },
      include: { assignee: true },
      take: 5,
    }),
    db.expenseClaim.findMany({
      where: { organizationId: orgId, status: { in: ["PENDING", "APPROVED"] } },
      orderBy: { expenseDate: "asc" },
      include: { submittedBy: true },
    }),
    db.federationAnnouncement.findMany({ orderBy: { createdAt: "desc" }, take: 3 }),
    db.qrScan.findMany({
      where: { organizationId: orgId },
      orderBy: { scannedAt: "desc" },
      take: 5,
      include: { scannedBy: true },
    }),
  ]);

  const outstandingDues = accountSums.reduce((sum, s) => sum + Number(s._sum.amount ?? 0), 0);
  const pendingExpenseTotal = pendingExpenses.reduce((sum, c) => sum + Number(c.amount), 0);

  const stats = [
    { label: "Total members", value: memberCount, href: "/members" },
    { label: "Active members", value: activeCount, href: "/members" },
    { label: "Groups", value: groupCount, href: "/groups" },
    { label: "Open tasks", value: openTaskCount, href: "/tasks" },
    { label: "Outstanding dues (Rs.)", value: outstandingDues.toFixed(2), href: "/accounts" },
  ];

  return (
    <div>
      <h1 className="text-lg font-semibold text-slate-900">Dashboard</h1>
      <p className="mt-1 text-sm text-slate-500">
        An overview of {session.organizationName}&apos;s members, work, and books.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="p-5 transition-shadow hover:shadow-md">
              <p className="text-sm text-slate-500">{stat.label}</p>
              <p className="mt-1 text-2xl font-semibold text-brand-700">{stat.value}</p>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Upcoming events</h2>
          {upcomingEvents.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Nothing scheduled.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {upcomingEvents.map((e) => (
                <li key={e.id} className="flex items-center justify-between py-2 text-sm">
                  <Link href={`/events/${e.id}`} className="font-medium text-brand-700">
                    {e.name}
                  </Link>
                  <span className="flex items-center gap-2 text-slate-500">
                    {e.eventDate.toLocaleDateString()}
                    <Badge>{e.status}</Badge>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Overdue dues</h2>
            {overdue.count > 0 && <Badge tone="amber">{overdue.count}</Badge>}
          </div>
          {overdue.count === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No one is overdue right now.</p>
          ) : (
            <>
              <p className="mt-1 text-xs text-slate-500">
                {overdue.count} member{overdue.count === 1 ? "" : "s"} past due, Rs. {fmt(overdue.totalOwed)} owed in
                total.
              </p>
              <ul className="mt-3 divide-y divide-slate-100">
                {overdue.topOverdue.map((o) => (
                  <li key={o.memberId} className="flex items-center justify-between py-2 text-sm">
                    <Link href={`/members/${o.memberId}`} className="font-medium text-brand-700">
                      {o.memberName}
                    </Link>
                    <span className="font-medium text-red-600">Rs. {fmt(o.outstanding)}</span>
                  </li>
                ))}
              </ul>
              <Link href="/dues" className="mt-3 inline-block text-sm text-brand-700">
                Go to Dues →
              </Link>
            </>
          )}
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Overdue tasks</h2>
            {overdueTaskCount > 0 && <Badge tone="amber">{overdueTaskCount}</Badge>}
          </div>
          {overdueTaskCount === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Nothing overdue right now.</p>
          ) : (
            <>
              <ul className="mt-3 divide-y divide-slate-100">
                {overdueTasks.map((t) => (
                  <li key={t.id} className="flex items-center justify-between py-2 text-sm">
                    <div>
                      <p className="font-medium text-slate-800">{t.title}</p>
                      <p className="text-xs text-slate-500">{t.assignee ? t.assignee.name : "Unassigned"}</p>
                    </div>
                    <span className="font-medium text-red-600">Due {t.dueDate!.toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
              <Link href="/tasks" className="mt-3 inline-block text-sm text-brand-700">
                Go to Tasks →
              </Link>
            </>
          )}
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Pending expense claims</h2>
            {pendingExpenses.length > 0 && <Badge tone="amber">{pendingExpenses.length}</Badge>}
          </div>
          {pendingExpenses.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">Nothing waiting on approval or payment.</p>
          ) : (
            <>
              <p className="mt-1 text-xs text-slate-500">
                Rs. {fmt(pendingExpenseTotal)} across {pendingExpenses.length} claim
                {pendingExpenses.length === 1 ? "" : "s"} awaiting approval or payment.
              </p>
              <ul className="mt-3 divide-y divide-slate-100">
                {pendingExpenses.slice(0, 5).map((c) => (
                  <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                    <div>
                      <p className="font-medium text-slate-800">{c.description}</p>
                      <p className="text-xs text-slate-500">
                        {c.submittedBy.name} · <Badge tone={c.status === "PENDING" ? "amber" : "blue"}>{c.status}</Badge>
                      </p>
                    </div>
                    <span className="font-medium text-slate-700">Rs. {fmt(Number(c.amount))}</span>
                  </li>
                ))}
              </ul>
              <Link href="/expenses" className="mt-3 inline-block text-sm text-brand-700">
                Go to Expenses →
              </Link>
            </>
          )}
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">ASA Federation</h2>
          {announcements.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No announcements from ASA right now.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {announcements.map((a) => (
                <li key={a.id} className="py-2 text-sm">
                  <p className="font-medium text-slate-800">{a.title}</p>
                  <p className="text-xs text-slate-500">{a.createdAt.toLocaleDateString()}</p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/federation" className="mt-3 inline-block text-sm text-brand-700">
            Go to ASA Federation →
          </Link>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Recent QR activity</h2>
          <p className="mt-1 text-xs text-slate-500">
            Every QR scan or shared link open is logged here — visible to anyone logged in (there&apos;s no
            email/push notifications in this app, so this is how the President, the Secretary, and everyone
            else sees it).
          </p>
          {recentQrScans.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No QR codes scanned or links opened yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {recentQrScans.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <Link href={QR_PATH[s.kind](s.targetId)} className="font-medium text-brand-700">
                      {s.targetLabel}
                    </Link>
                    <span className="ml-2 text-xs text-slate-400">
                      {QR_NOUN[s.kind]} · {s.via === "LINK" ? "shared link opened" : "QR scanned"}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {s.scannedAt.toLocaleString()}
                    {s.scannedBy ? ` · ${s.scannedBy.name}` : " · not logged in"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
