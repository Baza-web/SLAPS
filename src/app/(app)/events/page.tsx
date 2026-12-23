import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { createEvent } from "./actions";
import type { EventStatus } from "@prisma/client";

const STATUS_TONE = { PLANNED: "slate", CONFIRMED: "green", COMPLETED: "blue", CANCELLED: "red" } as const;
const STATUS_OPTIONS: EventStatus[] = ["PLANNED", "CONFIRMED", "COMPLETED", "CANCELLED"];

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const session = await requireSession();
  const [events, totalCount] = await Promise.all([
    db.event.findMany({
      where: {
        organizationId: session.organizationId,
        ...(status && { status: status as EventStatus }),
      },
      orderBy: { eventDate: "desc" },
      include: { _count: { select: { tasks: true, projects: true } } },
    }),
    db.event.count({ where: { organizationId: session.organizationId } }),
  ]);

  const filtered = Boolean(status);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Events"
        description={
          filtered
            ? `${events.length} of ${totalCount} event${totalCount === 1 ? "" : "s"} match`
            : "AGMs, Members' Day, CSR projects — plan and track them here."
        }
      />

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">New event</h2>
        <form action={createEvent} className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Event name">
            <input name="name" required className={inputClass} />
          </Field>
          <Field label="Date">
            <input type="date" name="eventDate" required className={inputClass} />
          </Field>
          <Field label="Venue">
            <input name="venue" className={inputClass} />
          </Field>
          <Field label="Description">
            <input name="description" className={inputClass} />
          </Field>
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="submit">+ Create event</Button>
          </div>
        </form>
      </Card>

      {totalCount > 0 && (
        <form className="flex flex-wrap items-end gap-3">
          <label className="block text-sm font-medium text-slate-700">
            Status
            <select name="status" defaultValue={status ?? ""} className={inputClass}>
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="secondary">
            Filter
          </Button>
          {filtered && (
            <Link href="/events" className="text-sm text-slate-500 hover:text-slate-800">
              Clear
            </Link>
          )}
        </form>
      )}

      {events.length === 0 ? (
        <EmptyState title={filtered ? "No events match" : "No events yet"} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((e) => (
            <Link key={e.id} href={`/events/${e.id}`}>
              <Card className="p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between">
                  <p className="font-medium text-slate-900">{e.name}</p>
                  <Badge tone={STATUS_TONE[e.status]}>{e.status}</Badge>
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  {e.eventDate.toLocaleDateString()} {e.venue ? `· ${e.venue}` : ""}
                </p>
                <p className="mt-3 text-xs text-slate-400">
                  {e._count.projects} project(s) · {e._count.tasks} task(s)
                </p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
