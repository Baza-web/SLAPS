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

export default async function BalanceSheetPage({
  searchParams,
}: {
  searchParams: Promise<{ asOf?: string }>;
}) {
  const { asOf } = await searchParams;
  const session = await requireSession();

  const asOfDate = asOf ? new Date(asOf) : new Date();
  // End-of-day, so a posting dated "today" is included.
  asOfDate.setHours(23, 59, 59, 999);

  const [accounts, sums] = await Promise.all([
    db.account.findMany({ where: { organizationId: session.organizationId }, orderBy: { code: "asc" } }),
    db.posting.groupBy({
      by: ["accountId"],
      where: { organizationId: session.organizationId, entry: { date: { lte: asOfDate } } },
      _sum: { amount: true },
    }),
  ]);

  const balanceByAccount = new Map(sums.map((s) => [s.accountId, Number(s._sum.amount ?? 0)]));

  const assets = accounts.filter((a) => a.type === "ASSET").map((a) => ({ ...a, balance: balanceByAccount.get(a.id) ?? 0 }));
  const liabilities = accounts
    .filter((a) => a.type === "LIABILITY")
    .map((a) => ({ ...a, balance: -(balanceByAccount.get(a.id) ?? 0) }));
  const equity = accounts
    .filter((a) => a.type === "EQUITY")
    .map((a) => ({ ...a, balance: -(balanceByAccount.get(a.id) ?? 0) }));

  const totalAssets = assets.reduce((sum, a) => sum + a.balance, 0);
  const totalLiabilities = liabilities.reduce((sum, a) => sum + a.balance, 0);
  const totalEquityAccounts = equity.reduce((sum, a) => sum + a.balance, 0);

  // Income and Expense are nominal accounts — their net effect to date hasn't
  // been closed into an equity account, so it's shown as a computed
  // "Accumulated Fund" line. This is what makes Assets = Liabilities + Equity
  // hold without a formal period-end closing entry.
  const incomeTotal = accounts
    .filter((a) => a.type === "INCOME")
    .reduce((sum, a) => sum - (balanceByAccount.get(a.id) ?? 0), 0);
  const expenseTotal = accounts
    .filter((a) => a.type === "EXPENSE")
    .reduce((sum, a) => sum + (balanceByAccount.get(a.id) ?? 0), 0);
  const accumulatedFund = incomeTotal - expenseTotal;

  const totalEquity = totalEquityAccounts + accumulatedFund;
  const balanced = Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.005;

  return (
    <div className="space-y-6">
      <AccountsNav />
      <PageHeader
        title="Statement of Financial Position"
        description="What SLAAPS owns and owes, as of a date — the Balance Sheet."
        action={
          <div className="flex items-end gap-2">
            <form className="flex items-end gap-2 print:hidden">
              <Field label="As of">
                <input
                  type="date"
                  name="asOf"
                  defaultValue={asOfDate.toISOString().slice(0, 10)}
                  className={inputClass}
                />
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
            As of {asOfDate.toLocaleDateString()}
          </h2>
          <Badge tone={balanced ? "green" : "red"}>{balanced ? "Balanced" : "Out of balance"}</Badge>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Assets</h3>
            <ul className="space-y-1.5 text-sm">
              {assets.map((a) => (
                <li key={a.id} className="flex items-center justify-between">
                  <Link href={`/accounts/${a.id}`} className="text-slate-700 hover:text-brand-700">
                    {a.name}
                  </Link>
                  <span className="tabular-nums text-slate-800">{fmt(a.balance)}</span>
                </li>
              ))}
              {assets.length === 0 && <li className="text-slate-400">No asset accounts</li>}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
              <span>Total Assets</span>
              <span className="tabular-nums">{fmt(totalAssets)}</span>
            </div>
          </div>

          <div className="p-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Liabilities</h3>
            <ul className="space-y-1.5 text-sm">
              {liabilities.map((a) => (
                <li key={a.id} className="flex items-center justify-between">
                  <Link href={`/accounts/${a.id}`} className="text-slate-700 hover:text-brand-700">
                    {a.name}
                  </Link>
                  <span className="tabular-nums text-slate-800">{fmt(a.balance)}</span>
                </li>
              ))}
              {liabilities.length === 0 && <li className="text-slate-400">No liability accounts</li>}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
              <span>Total Liabilities</span>
              <span className="tabular-nums">{fmt(totalLiabilities)}</span>
            </div>

            <h3 className="mb-3 mt-6 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Equity / Accumulated Fund
            </h3>
            <ul className="space-y-1.5 text-sm">
              {equity.map((a) => (
                <li key={a.id} className="flex items-center justify-between">
                  <Link href={`/accounts/${a.id}`} className="text-slate-700 hover:text-brand-700">
                    {a.name}
                  </Link>
                  <span className="tabular-nums text-slate-800">{fmt(a.balance)}</span>
                </li>
              ))}
              <li className="flex items-center justify-between">
                <span className="text-slate-700">Accumulated Surplus / (Deficit)</span>
                <span className="tabular-nums text-slate-800">{fmt(accumulatedFund)}</span>
              </li>
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900">
              <span>Total Equity</span>
              <span className="tabular-nums">{fmt(totalEquity)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t-2 border-slate-300 px-5 py-3 text-sm font-semibold text-slate-900">
          <span>Total Liabilities + Equity</span>
          <span className="tabular-nums">{fmt(totalLiabilities + totalEquity)}</span>
        </div>
      </Card>

      <p className="text-xs text-slate-400">
        The Accumulated Surplus / (Deficit) line is Income minus Expenditure to date, not yet closed
        into a named equity account — it is what makes this statement balance without a formal
        period-end closing entry. See the Income &amp; Expenditure statement for the breakdown.
      </p>
    </div>
  );
}
