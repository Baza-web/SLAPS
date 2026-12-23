import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Button, EmptyState } from "@/components/ui";
import { QrCard } from "@/components/qr-card";
import { CheckInForm } from "@/components/check-in-form";
import { checkIn, deleteMeeting } from "../actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "Select your name to check in.",
  already_checked_in: "You're already checked in to this meeting.",
};

export default async function MeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ meetingId: string }>;
  searchParams: Promise<{ error?: string; distance?: string; checkedIn?: string }>;
}) {
  const { meetingId } = await params;
  const { error, distance, checkedIn } = await searchParams;
  const session = await requireSession();
  const canManage = session.role === "ADMIN" || session.role === "SUPER_ADMIN";

  const meeting = await db.meeting.findFirst({
    where: { id: meetingId, organizationId: session.organizationId },
    include: {
      branch: true,
      checkIns: { include: { member: true }, orderBy: { checkedInAt: "asc" } },
    },
  });
  if (!meeting) notFound();

  const members = await db.member.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { name: "asc" },
  });
  const checkedInMemberIds = new Set(meeting.checkIns.map((c) => c.memberId));
  const availableMembers = members.filter((m) => !checkedInMemberIds.has(m.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title={meeting.title}
        description={`${meeting.branch.name} · ${meeting.startsAt.toLocaleString()}`}
        action={
          <div className="flex gap-2">
            {meeting.checkIns.length > 0 && (
              <a href={`/attendance/${meeting.id}/export`}>
                <Button variant="secondary">Export CSV</Button>
              </a>
            )}
            <Link href="/attendance">
              <Button variant="secondary">← Attendance</Button>
            </Link>
          </div>
        }
      />

      {meeting.notes && <p className="text-sm text-slate-600">{meeting.notes}</p>}

      {checkedIn && (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          Checked in — thanks for confirming you're here.
        </p>
      )}
      {error === "too_far" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          You're about {distance ?? "?"} m from {meeting.branch.name}, which is outside its{" "}
          {meeting.branch.radiusMeters} m check-in radius. Move closer to the venue and try again.
        </p>
      )}
      {error && error !== "too_far" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Could not check in."}
        </p>
      )}

      <Card className="p-5">
        <QrCard kind="MEETING" id={meeting.id} label={meeting.title} />
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Check in</h2>
        <p className="mt-1 text-xs text-slate-500">
          Needs your device's location to confirm you're within {meeting.branch.radiusMeters} m of{" "}
          {meeting.branch.name}.
        </p>
        {availableMembers.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Everyone is already checked in.</p>
        ) : (
          <div className="mt-3">
            <CheckInForm action={checkIn.bind(null, meeting.id)} members={availableMembers} />
          </div>
        )}
      </Card>

      {meeting.checkIns.length === 0 ? (
        <EmptyState title="No check-ins yet" />
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Checked in ({meeting.checkIns.length})
            </h2>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-2">Member</th>
                <th className="px-5 py-2">Checked in at</th>
                <th className="px-5 py-2 text-right">Distance from venue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {meeting.checkIns.map((c) => (
                <tr key={c.id}>
                  <td className="px-5 py-2 text-slate-800">{c.member.name}</td>
                  <td className="px-5 py-2 text-slate-500">{c.checkedInAt.toLocaleString()}</td>
                  <td className="px-5 py-2 text-right tabular-nums text-slate-500">
                    {Math.round(c.distanceMeters)} m
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {canManage && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Delete this meeting</h2>
          <p className="mt-1 text-xs text-slate-500">Also removes every check-in recorded against it.</p>
          <form action={deleteMeeting.bind(null, meeting.id)} className="mt-3">
            <Button type="submit" variant="ghost">
              Delete meeting
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
