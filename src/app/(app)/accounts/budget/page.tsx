import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass } from "@/components/ui";
import { AccountsNav } from "@/components/accounts-nav";
import { PrintButton } from "@/components/print-button";
import { setBudget } from "./actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "An account, fiscal year, and amount are all required.",
};

function fmt(n: number) {
  const abs = Math.abs(n).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `(${abs})` : abs;
}

export default async function BudgetPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; error?: string }>;
}) {
  const { year, error } = await searchParams;
  const session = await requireSession();
  const fiscalYear = year ? Number(year) : new Date().getFullYear();

  const yearStart = new Date(fiscalYear, 0, 1);
  const yearEnd = new Date(fiscalYear, 11, 31, 23, 59, 59, 999);

  const [accounts, budgets, sums] = await Promise.all([
    db.account.findMany({
      where: { organizationId: session.organizationId, type: { in: ["INCOME", "EXPENSE"] } },
      orderBy: { code: "asc" },
    }),
    db.budget.findMany({ where: { organizationId: session.organizationId, fiscalYear } }),
    db.posting.groupBy({
      by: ["accountId"],
      where: {
        organizationId: session.organizationId,
        entry: { date: { gte: yearStart, lte: yearEnd } },
      },
      _sum: { amount: true },
    }),
  ]);

  const budgetByAccount = new Map(budgets.map((b) => [b.accountId, b]));
  const actualByAccount = new Map(sums.map((s) => [s.accountId, Number(s._sum.amount ?? 0)]));

  const rows = accounts.map((a) => {
    const budget = budgetByAccount.get(a.id);
    const budgeted = budget ? Number(budget.amount) : 0;
    const rawActual = actualByAccount.get(a.id) ?? 0;
    const actual = a.type === "INCOME" ? -rawActual : rawActual;
    const variance = budgeted - actual;
    // For Expense, under budget (variance >= 0) is favorable. For Income, the
    // opposite: exceeding the budgeted amount (variance <= 0) is favorable.
    const favorable = a.type === "EXPENSE" ? variance >= 0 : variance <= 0;
    const pctUsed = budgeted > 0 ? (actual / budgeted) * 100 : null;
    return { account: a, budget, budgeted, actual, variance, favorable, pctUsed };
  });

  const totalBudgeted = rows.reduce((sum, r) => sum + r.budgeted, 0);
  const totalActual = rows.reduce((sum, r) => sum + r.actual, 0);

  return (
    <div className="space-y-6">
      <AccountsNav />
      <PageHeader
        title="Budget"
        description="Planned income and expenditure for a fiscal year, against what actually posted."
        action={
          <div className="flex flex-wrap items-end gap-2">
            <form className="flex items-end gap-2 print:hidden">
              <Field label="Fiscal year">
                <input type="number" name="year" defaultValue={fiscalYear} className={inputClass} style={{ width: 110 }} />
              </Field>
              <Button type="submit" variant="secondary">
                View
              </Button>
            </form>
            <a href={`/accounts/budget/export?year=${fiscalYear}`} className="print:hidden">
              <Button variant="secondary">Export CSV</Button>
            </a>
            <PrintButton />
          </div>
        }
      />

      <p className="hidden text-sm font-medium text-slate-700 print:block">{session.organizationName}</p>

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 print:hidden">
          {ERROR_MESSAGE[error] ?? "Could not save this."}
        </p>
      )}

      <Card className="overflow-hidden print:border-0 print:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Fiscal year {fiscalYear}</h2>
        </div>

        {accounts.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-slate-500">
            No Income or Expense accounts yet — add some on the{" "}
            <Link href="/accounts" className="text-brand-700">
              Chart of Accounts
            </Link>{" "}
            tab first.
          </p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2">Account</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2">Budgeted</th>
                <th className="px-4 py-2">Actual</th>
                <th className="px-4 py-2">Variance</th>
                <th className="px-4 py-2 print:hidden">Set budget</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.account.id}>
                  <td className="px-4 py-2">
                    <Link href={`/accounts/${r.account.id}`} className="text-slate-700 hover:text-brand-700">
                      {r.account.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2">
                    <Badge tone={r.account.type === "INCOME" ? "green" : "amber"}>{r.account.type}</Badge>
                  </td>
                  <td className="px-4 py-2 tabular-nums text-slate-800">{fmt(r.budgeted)}</td>
                  <td className="px-4 py-2 tabular-nums text-slate-800">{fmt(r.actual)}</td>
                  <td
                    className={`px-4 py-2 tabular-nums font-medium ${
                      r.favorable ? "text-emerald-600" : "text-red-600"
                    }`}
                  >
                    {fmt(r.variance)}
                    {r.pctUsed !== null && (
                      <span className="ml-1 text-xs font-normal text-slate-400">({r.pctUsed.toFixed(0)}% used)</span>
                    )}
                  </td>
                  <td className="px-4 py-2 print:hidden">
                    <form action={setBudget} className="flex items-center gap-2">
                      <input type="hidden" name="accountId" value={r.account.id} />
                      <input type="hidden" name="fiscalYear" value={fiscalYear} />
                      <input
                        type="number"
                        step="0.01"
                        name="amount"
                        defaultValue={r.budgeted || ""}
                        placeholder="0.00"
                        className={`${inputClass} w-28`}
                      />
                      <Button type="submit" variant="secondary">
                        Save
                      </Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-300 text-sm font-semibold text-slate-900">
              <tr>
                <td className="px-4 py-3" colSpan={2}>
                  Total
                </td>
                <td className="px-4 py-3 tabular-nums">{fmt(totalBudgeted)}</td>
                <td className="px-4 py-3 tabular-nums">{fmt(totalActual)}</td>
                <td className="px-4 py-3 tabular-nums" colSpan={2}>
                  {fmt(totalBudgeted - totalActual)}
                </td>
              </tr>
            </tfoot>
          </table>
        )}
      </Card>
    </div>
  );
}
