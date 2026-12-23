import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass } from "@/components/ui";
import { AccountsNav } from "@/components/accounts-nav";
import { updateAccount, toggleCleared } from "../actions";
import type { AccountType } from "@prisma/client";

const TYPE_LABEL: Record<AccountType, string> = {
  ASSET: "Asset",
  LIABILITY: "Liability",
  EQUITY: "Equity",
  INCOME: "Income",
  EXPENSE: "Expense",
};

const TYPE_ORDER: AccountType[] = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"];

function fmt(n: number) {
  return n.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const ERROR_MESSAGE: Record<string, string> = {
  missing: "Name, code, and type are all required.",
  duplicate_code: "An account with that code already exists.",
};

export default async function AccountDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const session = await requireSession();

  const account = await db.account.findFirst({ where: { id, organizationId: session.organizationId } });
  if (!account) notFound();

  const postings = await db.posting.findMany({
    where: { accountId: id, organizationId: session.organizationId },
    include: { entry: { include: { member: true } } },
    orderBy: { entry: { date: "asc" } },
  });

  const locked = postings.length > 0;
  let running = 0;

  return (
    <div className="space-y-6">
      <AccountsNav />
      <PageHeader
        title={account.name}
        description={account.code}
        action={
          <div className="flex gap-2">
            <a href={`/accounts/${account.id}/export`}>
              <Button variant="secondary">Export ledger</Button>
            </a>
            <Link href="/accounts">
              <Button variant="secondary">← Chart of accounts</Button>
            </Link>
          </div>
        }
      />

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Could not save this account."}
        </p>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Edit account</h2>
        {locked && (
          <p className="mt-1 text-xs text-amber-700">
            This account has {postings.length} posting{postings.length === 1 ? "" : "s"} against it, so its
            code and type are locked to protect past reports — only the display name can change.
          </p>
        )}
        <form action={updateAccount.bind(null, id)} className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="Code">
            <input name="code" defaultValue={account.code} required disabled={locked} className={inputClass} />
          </Field>
          <Field label="Name">
            <input name="name" defaultValue={account.name} required className={inputClass} />
          </Field>
          <Field label="Type">
            <select name="type" defaultValue={account.type} disabled={locked} required className={inputClass}>
              {TYPE_ORDER.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit">Save</Button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">General ledger</h2>
          {postings.length > 0 && (
            <span className="text-xs text-slate-500">
              {postings.filter((p) => p.clearedAt).length} of {postings.length} cleared against the bank statement
            </span>
          )}
        </div>
        {postings.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">No postings against this account yet.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-2">Date</th>
                <th className="px-5 py-2">Description</th>
                <th className="px-5 py-2 text-right">Debit</th>
                <th className="px-5 py-2 text-right">Credit</th>
                <th className="px-5 py-2 text-right">Balance</th>
                <th className="px-5 py-2">Cleared</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {postings.map((p) => {
                const amt = Number(p.amount);
                running += amt;
                return (
                  <tr key={p.id}>
                    <td className="px-5 py-2 text-slate-500">{p.entry.date.toLocaleDateString()}</td>
                    <td className="px-5 py-2 text-slate-800">
                      {p.entry.description}
                      {p.entry.member && <span className="text-slate-400"> · {p.entry.member.name}</span>}
                    </td>
                    <td className="px-5 py-2 text-right tabular-nums text-slate-800">
                      {amt > 0 ? fmt(amt) : ""}
                    </td>
                    <td className="px-5 py-2 text-right tabular-nums text-slate-800">
                      {amt < 0 ? fmt(-amt) : ""}
                    </td>
                    <td className="px-5 py-2 text-right tabular-nums text-slate-500">
                      {running < 0 ? `(${fmt(-running)})` : fmt(running)}
                    </td>
                    <td className="px-5 py-2">
                      <form action={toggleCleared.bind(null, account.id, p.id)}>
                        {p.clearedAt ? (
                          <button
                            type="submit"
                            title="Click to undo"
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 hover:bg-emerald-200"
                          >
                            ✓ {p.clearedAt.toLocaleDateString()}
                          </button>
                        ) : (
                          <button
                            type="submit"
                            className="rounded-full border border-slate-300 px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-50"
                          >
                            Mark cleared
                          </button>
                        )}
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      <Card className="p-4">
        <Badge tone="slate">{TYPE_LABEL[account.type]} account</Badge>
      </Card>
    </div>
  );
}
