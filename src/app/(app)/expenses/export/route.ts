import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { stringifyCsv } from "@/lib/csv";

function fmt(n: number) {
  return n.toFixed(2);
}

const HEADER = [
  "submittedBy",
  "account",
  "amount",
  "expenseDate",
  "description",
  "status",
  "reviewedBy",
  "reviewNote",
  "paidDate",
];

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const claims = await db.expenseClaim.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { expenseDate: "desc" },
    include: { submittedBy: true, reviewedBy: true, account: true, journalEntry: true },
  });

  const rows = [
    HEADER,
    ...claims.map((c) => [
      c.submittedBy.name,
      c.account.name,
      fmt(Number(c.amount)),
      c.expenseDate.toISOString().slice(0, 10),
      c.description,
      c.status,
      c.reviewedBy?.name ?? "",
      c.reviewNote ?? "",
      c.journalEntry?.date.toISOString().slice(0, 10) ?? "",
    ]),
  ];

  const csv = stringifyCsv(rows);
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="expense-claims-${date}.csv"`,
    },
  });
}
