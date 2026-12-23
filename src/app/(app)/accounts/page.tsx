import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { AccountsNav } from "@/components/accounts-nav";
import { PrintButton } from "@/components/print-button";
import { createAccount, deleteAccount } from "./actions";
import type { AccountType } from "@prisma/client";

const TYPE_LABEL: Record<AccountType, string> = {
  ASSET: "Assets",
  LIABILITY: "Liabilities",
  EQUITY: "Equity",
  INCOME: "Income",
  EXPENSE: "Expenses",
};

const TYPE_ORDER: AccountType[] = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"];

function fmt(n: number) {
  return n.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  const [accounts, sums] = await Promise.all([
    db.account.findMany({ where: { organizationId: session.organizationId }, orderBy: { code: "asc" } }),
    db.posting.groupBy({
      by: ["accountId"],
      where: { organizationId: session.organizationId },
      _sum: { amount: true },
    }),
  ]);

  const balanceByAccount = new Map(sums.map((s) => [s.accountId, Number(s._sum.amount ?? 0)]));

  let totalDebit = 0;
  let totalCredit = 0;

  const rows = accounts.map((a) => {
    const balance = balanceByAccount.get(a.id) ?? 0;
    const debit = balance > 0 ? balance : 0;
    const credit = balance < 0 ? -balance : 0;
    totalDebit += debit;
    totalCredit += credit;
    return { ...a, debit, credit };
  });

  const balanced = Math.abs(totalDebit - totalCredit) < 0.005;

  return (
    <div className="space-y-6">
      <AccountsNav />
      <PageHeader
        title="Chart of Accounts"
        description="The accounts behind every ledger entry, and the trial balance they roll up to."
        action={
          <div className="flex gap-2">
            <div className="flex gap-2 print:hidden">
              <a href="/accounts/export">
                <Button variant="secondary">Export trial balance</Button>
              </a>
              <a href="/accounts/export/beancount">
                <Button variant="secondary">Export .beancount</Button>
              </a>
              <Link href="/accounts/entries">
                <Button variant="secondary">Journal entries →</Button>
              </Link>
            </div>
            <PrintButton />
          </div>
        }
      />

      <p className="hidden text-sm font-medium text-slate-700 print:block">{session.organizationName}</p>

      {error === "duplicate_code" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          An account with that code already exists.
        </p>
      )}
      {error === "has_postings" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          This account has postings against it and can&apos;t be deleted — that would rewrite past
          reports. Edit its name instead, or keep it and stop using it going forward.
        </p>
      )}

      <Card className="p-5 print:hidden">
        <h2 className="text-sm font-semibold text-slate-900">Add account</h2>
        <form action={createAccount} className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="Code">
            <input name="code" placeholder="Assets:Bank:Checking" required className={inputClass} />
          </Field>
          <Field label="Name">
            <input name="name" placeholder="Bank — Checking" required className={inputClass} />
          </Field>
          <Field label="Type">
            <select name="type" required className={inputClass}>
              {TYPE_ORDER.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit">+ Add account</Button>
        </form>
      </Card>

      {accounts.length === 0 ? (
        <EmptyState
          title="No accounts yet"
          description="Add your chart of accounts above, or run the seed script for a SLAAPS starter set."
        />
      ) : (
        <Card className="overflow-hidden print:border-0 print:shadow-none">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Trial balance</h2>
            <Badge tone={balanced ? "green" : "red"}>
              {balanced ? "Balanced" : "Out of balance"}
            </Badge>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-2">Account</th>
                <th className="px-5 py-2">Type</th>
                <th className="px-5 py-2 text-right">Debit</th>
                <th className="px-5 py-2 text-right">Credit</th>
                <th className="px-5 py-2 print:hidden" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {TYPE_ORDER.flatMap((type) => rows.filter((r) => r.type === type)).map((a) => (
                <tr key={a.id}>
                  <td className="px-5 py-2">
                    <Link href={`/accounts/${a.id}`} className="block hover:text-brand-700">
                      <p className="font-mono text-xs text-slate-500">{a.code}</p>
                      <p className="text-slate-800">{a.name}</p>
                    </Link>
                  </td>
                  <td className="px-5 py-2 text-slate-500">{TYPE_LABEL[a.type]}</td>
                  <td className="px-5 py-2 text-right tabular-nums text-slate-800">
                    {a.debit ? fmt(a.debit) : ""}
                  </td>
                  <td className="px-5 py-2 text-right tabular-nums text-slate-800">
                    {a.credit ? fmt(a.credit) : ""}
                  </td>
                  <td className="px-5 py-2 text-right print:hidden">
                    <form action={deleteAccount.bind(null, a.id)}>
                      <Button type="submit" variant="ghost">
                        Delete
                      </Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t-2 border-slate-300 font-semibold">
              <tr>
                <td className="px-5 py-2" colSpan={2}>
                  Total
                </td>
                <td className="px-5 py-2 text-right tabular-nums">{fmt(totalDebit)}</td>
                <td className="px-5 py-2 text-right tabular-nums">{fmt(totalCredit)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </Card>
      )}
    </div>
  );
}
