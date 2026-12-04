import { db } from "@/lib/db";

export default async function DashboardPage() {
  const [memberCount, activeCount, dueCount] = await Promise.all([
    db.member.count(),
    db.member.count({ where: { status: "ACTIVE" } }),
    db.payment.count({ where: { status: { in: ["DUE", "OVERDUE"] } } }),
  ]);

  const stats = [
    { label: "Total members", value: memberCount },
    { label: "Active members", value: activeCount },
    { label: "Outstanding dues", value: dueCount },
  ];

  return (
    <div>
      <h1 className="text-lg font-semibold text-slate-900">Dashboard</h1>
      <p className="mt-1 text-sm text-slate-500">
        Phase 0 scaffold — member directory, dues, and committee management land in later
        phases.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold text-brand-700">{stat.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
