import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Field, inputClass, Button } from "@/components/ui";
import { AccountsNav } from "@/components/accounts-nav";
import { PrintButton } from "@/components/print-button";

function fmt(n: number) {
  const abs = n.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `(${abs})` : abs;
}

export default async function IncomeStatementPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { from, to } = await searchParams;
  const session = await requireSession();

  const now = new Date();
  const fromDate = from ? new Date(from) : new Date(now.getFullYear(), 0, 1);
  const toDate = to ? new Date(to) : now;
  toDate.setHours(23, 59, 59, 999);

  const [accounts, sums] = await Promise.all([
    db.account.findMany({
      where: { organizationId: session.organizationId, type: { in: ["INCOME", "EXPENSE"] } },
      orderBy: { code: "asc" },
    }),
    db.posting.groupBy({
      by: ["accountId"],
      where: {
        organizationId: session.organizationId,
        entry: { date: { gte: fromDate, lte: toDate } },
      },
      _sum: { amount: true },
    }),
  ]);

  const balanceByAccount = new Map(sums.map((s) => [s.accountId, Number(s._sum.amount ?? 0)]));

  const income = accounts
    .filter((a) => a.type === "INCOME")
    .map((a) => ({ ...a, amount: -(balanceByAccount.get(a.id) ?? 0) }));
  const expense = accounts
    .filter((a) => a.type === "EXPENSE")
    .map((a) => ({ ...a, amount: balanceByAccount.get(a.id) ?? 0 }));

  const totalIncome = income.reduce((sum, a) => sum + a.amount, 0);
  const totalExpense = expense.reduce((sum, a) => sum + a.amount, 0);
  const surplus = totalIncome - totalExpense;

  return (
    <div className="space-y-6">
      <AccountsNav />
      <PageHeader
        title="Income & Expenditure Statement"
        description="Income against expenditure for a period, and the resulting surplus or deficit."
        action={
          <div className="flex flex-wrap items-end gap-2">
            <form className="flex flex-wrap items-end gap-2 print:hidden">
              <Field label="From">
                <input type="date" name="from" defaultValue={fromDate.toISOString().slice(0, 10)} className={inputClass} />
              </Field>
              <Field label="To">
                <input type="date" name="to" defaultValue={toDate.toISOString().slice(0, 10)} className={inputClass} />
              </Field>
              <Button type="submit" variant="secondary">
                View
              </Button>
            </form>
            <PrintButton />
          </div>
        }
      />

      <p className="hidden text-sm font-medium text-slate-700 print:block">{session.organizationName}</p>

      <Card className="overflow-hidden print:border-0 print:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            {fromDate.toLocaleDateString()} – {toDate.toLocaleDateString()}
          </h2>
          <Badge tone={surplus >= 0 ? "green" : "red"}>
            {surplus >= 0 ? "Surplus" : "Deficit"}
          </Badge>
        </div>

        <div className="divide-y divide-slate-200">
          <div className="p-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Income</h3>
            <ul className="space-y-1.5 text-sm">
              {income.map((a) => (
                <li key={a.id} className="flex items-center justify-between">
                  <Link href={`/accounts/${a.id}`} className="text-slate-700 hover:text-brand-700">
                    {a.name}
                  </Link>
                  <span className="tabular-nums text-slate-800">{fmt(a.amount)}</span>
                </li>
              ))}
              {income.length === 0 && <li className="text-slate-400">No income recorded for this period</li>}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
              <span>Total Income</span>
              <span className="tabular-nums">{fmt(totalIncome)}</span>
            </div>
          </div>

          <div className="p-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Expenditure</h3>
            <ul className="space-y-1.5 text-sm">
              {expense.map((a) => (
                <li key={a.id} className="flex items-center justify-between">
                  <Link href={`/accounts/${a.id}`} className="text-slate-700 hover:text-brand-700">
                    {a.name}
                  </Link>
                  <span className="tabular-nums text-slate-800">{fmt(a.amount)}</span>
                </li>
              ))}
              {expense.length === 0 && <li className="text-slate-400">No expenditure recorded for this period</li>}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
              <span>Total Expenditure</span>
              <span className="tabular-nums">{fmt(totalExpense)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t-2 border-slate-300 px-5 py-3 text-sm font-semibold text-slate-900">
          <span>{surplus >= 0 ? "Surplus" : "Deficit"} for the period</span>
          <span className="tabular-nums">{fmt(surplus)}</span>
        </div>
      </Card>
    </div>
  );
}
