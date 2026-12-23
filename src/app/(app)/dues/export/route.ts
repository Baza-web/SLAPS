import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { stringifyCsv } from "@/lib/csv";

const RECEIVABLE_CODE = "Assets:Receivable:Members";

function fmt(n: number) {
  return n.toFixed(2);
}

// Columns go beyond the ledger-based /accounts/export: this is about the
// per-member schedule (tier, period, status), not postings — what a
// Treasurer needs for the AGM's membership/renewal report, not the books.
const HEADER = [
  "member",
  "tier",
  "status",
  "periodStart",
  "periodEnd",
  "annualAmount",
  "outstandingBalance",
  "overdue",
];

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const [subscriptions, receivablePostings] = await Promise.all([
    db.membershipSubscription.findMany({
      where: { organizationId: session.organizationId },
      include: { member: { include: { tier: true } } },
      orderBy: { member: { name: "asc" } },
    }),
    db.posting.findMany({
      where: {
        organizationId: session.organizationId,
        account: { organizationId: session.organizationId, code: RECEIVABLE_CODE },
        entry: { organizationId: session.organizationId, memberId: { not: null } },
      },
      select: { amount: true, entry: { select: { memberId: true } } },
    }),
  ]);

  const outstandingByMember = new Map<string, number>();
  for (const p of receivablePostings) {
    const memberId = p.entry.memberId!;
    outstandingByMember.set(memberId, (outstandingByMember.get(memberId) ?? 0) + Number(p.amount));
  }

  const now = Date.now();
  const rows = [
    HEADER,
    ...subscriptions.map((sub) => {
      const outstanding = outstandingByMember.get(sub.memberId) ?? 0;
      const dueDate = new Date(sub.currentPeriodEnd);
      dueDate.setDate(dueDate.getDate() + sub.daysUntilDue);
      const overdue = sub.status === "ACTIVE" && dueDate.getTime() < now && outstanding > 0;
      return [
        sub.member.name,
        sub.member.tier.name,
        sub.status,
        sub.currentPeriodStart.toISOString().slice(0, 10),
        sub.currentPeriodEnd.toISOString().slice(0, 10),
        fmt(Number(sub.annualAmount)),
        fmt(outstanding),
        overdue ? "yes" : "no",
      ];
    }),
  ];

  const csv = stringifyCsv(rows);
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="dues-${date}.csv"`,
    },
  });
}
