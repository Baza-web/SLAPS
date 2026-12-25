import { fmtDateTime } from "@/lib/dates";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { createMeeting } from "./actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "Title, branch, and start time are all required.",
};

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  const canManage = session.role === "ADMIN" || session.role === "SUPER_ADMIN";

  const [meetings, branches] = await Promise.all([
    db.meeting.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { startsAt: "desc" },
      include: { branch: true, _count: { select: { checkIns: true } } },
    }),
    db.branch.findMany({ where: { organizationId: session.organizationId }, orderBy: { name: "asc" } }),
  ]);

  const now = new Date();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance"
        description="Who showed up to a meeting, verified by a geofenced check-in — activity monitoring, not payroll."
        action={
          canManage ? (
            <Link href="/attendance/branches">
              <Button variant="secondary">Manage branches</Button>
            </Link>
          ) : undefined
        }
      />

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Could not schedule this meeting."}
        </p>
      )}

      {canManage && (
        <Card className="p-5">
          <h2>Schedule a meeting</h2>
          {branches.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">
              Add a branch first on the{" "}
              <Link href="/attendance/branches" className="text-brand-700">
                Branches
              </Link>{" "}
              page — a meeting needs a venue with a geofence.
            </p>
          ) : (
            <form action={createMeeting} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Title">
                <input name="title" placeholder="e.g. Monthly Committee Meeting" required className={inputClass} />
              </Field>
              <Field label="Branch">
                <select name="branchId" required className={inputClass}>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Starts at">
                <input name="startsAt" type="datetime-local" required className={inputClass} />
              </Field>
              <Field label="Notes (optional)">
                <input name="notes" className={inputClass} />
              </Field>
              <div className="flex items-end">
                <Button type="submit">+ Schedule meeting</Button>
              </div>
            </form>
          )}
        </Card>
      )}

      {meetings.length === 0 ? (
        <EmptyState
          title="No meetings yet"
          description={canManage ? "Schedule one above." : "An Admin or Super Admin can schedule one."}
        />
      ) : (
        <div className="space-y-3">
          {meetings.map((m) => (
            <Link key={m.id} href={`/attendance/${m.id}`} className="block">
              <Card className="flex flex-wrap items-center justify-between gap-3 p-5 hover:border-brand-300">
                <div>
                  <p className="font-medium text-slate-900">{m.title}</p>
                  <p className="text-sm text-slate-500">
                    {m.branch.name} · {fmtDateTime(m.startsAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={m.startsAt > now ? "blue" : "slate"}>
                    {m.startsAt > now ? "Upcoming" : "Past"}
                  </Badge>
                  <Badge tone="green">{m._count.checkIns} checked in</Badge>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
