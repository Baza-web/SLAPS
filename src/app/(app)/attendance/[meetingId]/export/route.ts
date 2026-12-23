import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { stringifyCsv } from "@/lib/csv";

const HEADER = ["member", "checkedInAt", "distanceMeters"];

export async function GET(request: NextRequest, { params }: { params: Promise<{ meetingId: string }> }) {
  const { meetingId } = await params;
  const session = await getSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const meeting = await db.meeting.findFirst({
    where: { id: meetingId, organizationId: session.organizationId },
    include: {
      branch: true,
      checkIns: { include: { member: true }, orderBy: { checkedInAt: "asc" } },
    },
  });
  if (!meeting) {
    return new NextResponse("Not found", { status: 404 });
  }

  const rows = [
    HEADER,
    ...meeting.checkIns.map((c) => [
      c.member.name,
      c.checkedInAt.toISOString(),
      c.distanceMeters.toFixed(1),
    ]),
  ];

  const csv = stringifyCsv(rows);
  const date = new Date().toISOString().slice(0, 10);
  const safeTitle = meeting.title.replace(/[^a-zA-Z0-9]+/g, "-");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="attendance-${safeTitle}-${date}.csv"`,
    },
  });
}
