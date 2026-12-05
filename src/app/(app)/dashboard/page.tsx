import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { Card, Badge } from "@/components/ui";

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
  ]);

  const outstandingDues = accountSums.reduce((sum, s) => sum + Number(s._sum.amount ?? 0), 0);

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

      <div className="mt-6">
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
      </div>
    </div>
  );
}
