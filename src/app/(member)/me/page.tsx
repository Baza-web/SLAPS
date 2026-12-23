import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireMemberSession } from "@/lib/member-auth";
import { outstandingBalance } from "@/app/(app)/dues/actions";

const STATUS_TONE: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-700",
  LAPSED: "bg-red-100 text-red-700",
  CANCELLED: "bg-slate-100 text-slate-600",
};

function fmt(n: number) {
  return n.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-LK", { year: "numeric", month: "short", day: "numeric" });
}

export default async function MeDashboardPage() {
  const session = await requireMemberSession();

  const member = await db.member.findFirst({
    where: { id: session.memberId, organizationId: session.organizationId },
    include: { tier: true, membershipSubscription: true },
  });
  if (!member) notFound();

  const outstanding = member.membershipSubscription
    ? await outstandingBalance(session.organizationId, member.id)
    : 0;

  const sub = member.membershipSubscription;
  const dueDate = sub ? new Date(sub.currentPeriodEnd) : null;
  if (dueDate && sub) dueDate.setDate(dueDate.getDate() + sub.daysUntilDue);
  const overdue = Boolean(sub && sub.status === "ACTIVE" && dueDate && dueDate < new Date() && outstanding > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Hello, {member.name.split(" ")[0]}</h1>
        <p className="mt-1 text-sm text-slate-500">Your membership at a glance.</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Your profile</h2>
          <Link href="/me/edit" className="text-sm font-medium text-brand-600 hover:underline">
            Edit
          </Link>
        </div>
        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-400">Tier</dt>
            <dd className="text-slate-800">{member.tier.name}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Job title</dt>
            <dd className="text-slate-800">{member.jobTitle || "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Email</dt>
            <dd className="text-slate-800">{member.email || "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-400">Phone</dt>
            <dd className="text-slate-800">{member.phone || "—"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-slate-400">Address</dt>
            <dd className="text-slate-800">{member.address || "—"}</dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Dues</h2>
        {!sub ? (
          <p className="mt-2 text-sm text-slate-500">You&apos;re not enrolled in annual dues yet.</p>
        ) : (
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[sub.status] ?? STATUS_TONE.CANCELLED}`}
              >
                {sub.status}
              </span>
              {overdue && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                  Overdue
                </span>
              )}
            </div>
            <p className="text-slate-600">
              Current period: {fmtDate(sub.currentPeriodStart)} – {fmtDate(sub.currentPeriodEnd)}
            </p>
            <p className="text-slate-600">Annual amount: Rs. {fmt(Number(sub.annualAmount))}</p>
            <p className={outstanding > 0 ? "font-medium text-red-600" : "font-medium text-emerald-600"}>
              {outstanding > 0 ? `Outstanding: Rs. ${fmt(outstanding)}` : "Paid in full"}
            </p>
            <p className="text-xs text-slate-400">
              To make a payment or query your balance, contact your Treasurer directly — this portal is for viewing
              your status only.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
