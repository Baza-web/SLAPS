import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { createEvent } from "./actions";

const STATUS_TONE = { PLANNED: "slate", CONFIRMED: "green", COMPLETED: "blue", CANCELLED: "red" } as const;

export default async function EventsPage() {
  const session = await requireSession();
  const events = await db.event.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { eventDate: "desc" },
    include: { _count: { select: { tasks: true, projects: true } } },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Events" description="AGMs, Members' Day, CSR projects — plan and track them here." />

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

      {events.length === 0 ? (
        <EmptyState title="No events yet" />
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
