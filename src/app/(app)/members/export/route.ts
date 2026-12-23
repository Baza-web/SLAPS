import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { stringifyCsv } from "@/lib/csv";

// Columns match /members/import exactly, so an exported file can be edited
// and re-imported without reshaping it first.
const HEADER = ["name", "email", "phone", "address", "jobTitle", "tier", "status"];

export async function GET(request: NextRequest) {
  // A Route Handler, unlike a page or server action — next/navigation's
  // redirect() isn't meant for this context, so the session check and its
  // redirect are both done directly here instead of via requireSession().
  const session = await getSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const members = await db.member.findMany({
    where: { organizationId: session.organizationId },
    include: { tier: true },
    orderBy: { name: "asc" },
  });

  const rows = [
    HEADER,
    ...members.map((m) => [
      m.name,
      m.email ?? "",
      m.phone ?? "",
      m.address ?? "",
      m.jobTitle ?? "",
      m.tier.name,
      m.status,
    ]),
  ];

  const csv = stringifyCsv(rows);
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="members-${date}.csv"`,
    },
  });
}
