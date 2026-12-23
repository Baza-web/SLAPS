import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { stringifyCsv } from "@/lib/csv";

function fmt(n: number) {
  return n.toFixed(2);
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const account = await db.account.findFirst({ where: { id, organizationId: session.organizationId } });
  if (!account) {
    return new NextResponse("Not found", { status: 404 });
  }

  const postings = await db.posting.findMany({
    where: { accountId: id, organizationId: session.organizationId },
    include: { entry: { include: { member: true } } },
    orderBy: { entry: { date: "asc" } },
  });

  let running = 0;
  const rows: string[][] = [["date", "description", "member", "debit", "credit", "balance", "cleared"]];

  for (const p of postings) {
    const amt = Number(p.amount);
    running += amt;
    rows.push([
      p.entry.date.toISOString().slice(0, 10),
      p.entry.description,
      p.entry.member?.name ?? "",
      amt > 0 ? fmt(amt) : "",
      amt < 0 ? fmt(-amt) : "",
      fmt(running),
      p.clearedAt ? p.clearedAt.toISOString().slice(0, 10) : "",
    ]);
  }

  const csv = stringifyCsv(rows);
  const date = new Date().toISOString().slice(0, 10);
  const safeCode = account.code.replace(/[^a-zA-Z0-9]+/g, "-");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ledger-${safeCode}-${date}.csv"`,
    },
  });
}
