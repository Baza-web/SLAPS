import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { MemberDuesSelect } from "@/components/member-dues-select";
import { enrollMember, renewSubscription, recordDuesPayment, markLapsed, cancelSubscription } from "./actions";

const RECEIVABLE_CODE = "Assets:Receivable:Members";

const STATUS_TONE = { ACTIVE: "green", LAPSED: "red", CANCELLED: "slate" } as const;

const ERROR_MESSAGE: Record<string, string> = {
  missing: "Fill in every required field.",
  already_enrolled: "That member already has a dues subscription.",
  invalid_amount: "Enter an amount greater than zero.",
  invalid_account: "Choose a bank or cash account to deposit the payment into, not the receivable account itself.",
};

function fmt(n: number) {
  return n.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-LK", { year: "numeric", month: "short", day: "numeric" });
}

export default async function DuesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  const orgId = session.organizationId;

  const [members, assetAccounts, receivablePostings] = await Promise.all([
    db.member.findMany({
      where: { organizationId: orgId },
      include: { tier: true, membershipSubscription: true },
      orderBy: { name: "asc" },
    }),
    db.account.findMany({
      where: { organizationId: orgId, type: "ASSET", code: { not: RECEIVABLE_CODE } },
      orderBy: { code: "asc" },
    }),
    // Relation filters never inherit org scoping from their parent — both
    // account and entry get organizationId directly too (CLAUDE.md).
    db.posting.findMany({
      where: {
        organizationId: orgId,
        account: { organizationId: orgId, code: RECEIVABLE_CODE },
        entry: { organizationId: orgId, memberId: { not: null } },
      },
      select: { amount: true, entry: { select: { memberId: true } } },
    }),
  ]);

  const outstandingByMember = new Map<string, number>();
  for (const p of receivablePostings) {
    const memberId = p.entry.memberId!;
    outstandingByMember.set(memberId, (outstandingByMember.get(memberId) ?? 0) + Number(p.amount));
  }

  const unenrolled = members.filter((m) => !m.membershipSubscription);
  const enrolled = members.filter((m) => m.membershipSubscription);
  const payable = enrolled.filter((m) => (outstandingByMember.get(m.id) ?? 0) > 0);
  // A receivable posting (e.g. a manually entered journal entry) can leave a
  // member owing money on the ledger with no MembershipSubscription row at
  // all — never hidden just because the subscription-based list above has
  // nothing to show for them (same reasoning as the Member detail page's
  // Dues card).
  const unenrolledOwing = unenrolled.filter((m) => (outstandingByMember.get(m.id) ?? 0) > 0);

  const now = Date.now();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dues"
        description="Annual membership dues, tracked as a schedule per member — enrolling and renewing post straight to the ledger, the same double-entry postings a manual journal entry would."
        action={
          enrolled.length > 0 ? (
            <a href="/dues/export">
              <Button variant="secondary">Export CSV</Button>
            </a>
          ) : undefined
        }
      />

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Something went wrong."}
        </div>
      )}

      {unenrolledOwing.length > 0 && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Owing, but not enrolled in dues</h2>
          <p className="mt-1 text-xs text-slate-500">
            Money owed on the ledger (e.g. a manually entered journal entry) with no dues subscription behind
            it — enroll them below to start tracking this as a proper schedule, or leave it as a one-off entry.
          </p>
          <ul className="mt-3 divide-y divide-slate-100">
            {unenrolledOwing.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                <Link href={`/members/${m.id}`} className="font-medium text-brand-700">
                  {m.name}
                </Link>
                <span className="font-medium text-red-600">Rs. {fmt(outstandingByMember.get(m.id) ?? 0)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {unenrolled.length > 0 && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Enroll a member in dues</h2>
          <p className="mt-1 text-xs text-slate-500">
            Creates the subscription and immediately raises its first dues invoice, dated today.
          </p>
          <form action={enrollMember} className="mt-4 flex flex-wrap items-end gap-3">
            <Field label="Member">
              <MemberDuesSelect
                members={unenrolled.map((m) => ({
                  id: m.id,
                  name: m.name,
                  tierName: m.tier.name,
                  defaultAmount: m.tier.defaultAnnualAmount ? Number(m.tier.defaultAnnualAmount) : null,
                }))}
              />
            </Field>
            <Button type="submit">+ Enroll &amp; invoice</Button>
          </form>
        </Card>
      )}

      {payable.length > 0 && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Record a dues payment</h2>
          <p className="mt-1 text-xs text-slate-500">
            Clears the member&apos;s receivable balance and deposits the amount into the account chosen.
          </p>
          <form action={recordDuesPayment} className="mt-4 flex flex-wrap items-end gap-3">
            <Field label="Member">
              <select name="memberId" required defaultValue="" className={inputClass}>
                <option value="" disabled>
                  Select a member…
                </option>
                {payable.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — owes Rs. {fmt(outstandingByMember.get(m.id) ?? 0)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Amount">
              <input name="amount" type="number" step="0.01" min="0.01" required className={inputClass} />
            </Field>
            <Field label="Deposited to">
              <select name="depositAccountId" required defaultValue="" className={inputClass}>
                <option value="" disabled>
                  Select an account…
                </option>
                {assetAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Date">
              <input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className={inputClass} />
            </Field>
            <Button type="submit">Record payment</Button>
          </form>
        </Card>
      )}

      {enrolled.length === 0 ? (
        <EmptyState
          title="No one is enrolled in dues yet"
          description="Enroll a member above to raise their first annual dues invoice."
        />
      ) : (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Subscriptions</h2>
          <ul className="mt-4 space-y-3">
            {enrolled.map((m) => {
              const sub = m.membershipSubscription!;
              const outstanding = outstandingByMember.get(m.id) ?? 0;
              const dueDate = new Date(sub.currentPeriodEnd);
              dueDate.setDate(dueDate.getDate() + sub.daysUntilDue);
              const isOverdue = sub.status === "ACTIVE" && dueDate.getTime() < now && outstanding > 0;

              return (
                <li key={sub.id} className="rounded-lg border border-slate-100 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <Link href={`/members/${m.id}`} className="text-sm font-medium text-brand-700">
                        {m.name}
                      </Link>
                      <span className="ml-2 text-xs text-slate-500">{m.tier.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={STATUS_TONE[sub.status]}>{sub.status}</Badge>
                      {isOverdue && <Badge tone="amber">Overdue</Badge>}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
                    <span>
                      Period: {fmtDate(sub.currentPeriodStart)} – {fmtDate(sub.currentPeriodEnd)}
                    </span>
                    <span>Annual: Rs. {fmt(Number(sub.annualAmount))}</span>
                    <span className={outstanding > 0 ? "font-medium text-red-600" : "text-emerald-600"}>
                      {outstanding > 0 ? `Owes Rs. ${fmt(outstanding)}` : "Paid in full"}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <form action={renewSubscription.bind(null, sub.id)} className="flex items-center gap-2">
                      <input
                        name="annualAmount"
                        type="number"
                        step="0.01"
                        min="0.01"
                        defaultValue={Number(sub.annualAmount)}
                        className={inputClass}
                        style={{ width: 110 }}
                      />
                      <Button type="submit" variant="secondary">
                        {sub.status === "ACTIVE" ? "Renew" : "Renew & reactivate"}
                      </Button>
                    </form>

                    {isOverdue && (
                      <form action={markLapsed.bind(null, sub.id)}>
                        <Button type="submit" variant="ghost">
                          Mark lapsed
                        </Button>
                      </form>
                    )}

                    {sub.status !== "CANCELLED" && (
                      <form action={cancelSubscription.bind(null, sub.id)}>
                        <Button type="submit" variant="ghost">
                          Cancel
                        </Button>
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
