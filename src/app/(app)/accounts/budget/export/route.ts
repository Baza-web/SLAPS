import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { stringifyCsv } from "@/lib/csv";

function fmt(n: number) {
  return n.toFixed(2);
}

const HEADER = ["account", "code", "type", "budgeted", "actual", "variance", "favorable", "pctUsed"];

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const yearParam = request.nextUrl.searchParams.get("year");
  const fiscalYear = yearParam ? Number(yearParam) : new Date().getFullYear();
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

  const rows = [
    HEADER,
    ...accounts.map((a) => {
      const budget = budgetByAccount.get(a.id);
      const budgeted = budget ? Number(budget.amount) : 0;
      const rawActual = actualByAccount.get(a.id) ?? 0;
      const actual = a.type === "INCOME" ? -rawActual : rawActual;
      const variance = budgeted - actual;
      const favorable = a.type === "EXPENSE" ? variance >= 0 : variance <= 0;
      const pctUsed = budgeted > 0 ? ((actual / budgeted) * 100).toFixed(0) : "";
      return [a.name, a.code, a.type, fmt(budgeted), fmt(actual), fmt(variance), favorable ? "yes" : "no", pctUsed];
    }),
  ];

  const csv = stringifyCsv(rows);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="budget-${fiscalYear}.csv"`,
    },
  });
}
