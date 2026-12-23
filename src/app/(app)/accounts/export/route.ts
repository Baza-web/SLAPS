import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { stringifyCsv } from "@/lib/csv";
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
  return n.toFixed(2);
}

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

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
  const rows: string[][] = [["code", "name", "type", "debit", "credit"]];

  for (const type of TYPE_ORDER) {
    for (const a of accounts.filter((acc) => acc.type === type)) {
      const balance = balanceByAccount.get(a.id) ?? 0;
      const debit = balance > 0 ? balance : 0;
      const credit = balance < 0 ? -balance : 0;
      totalDebit += debit;
      totalCredit += credit;
      rows.push([a.code, a.name, TYPE_LABEL[type], debit ? fmt(debit) : "", credit ? fmt(credit) : ""]);
    }
  }
  rows.push(["", "Total", "", fmt(totalDebit), fmt(totalCredit)]);

  const csv = stringifyCsv(rows);
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="trial-balance-${date}.csv"`,
    },
  });
}
