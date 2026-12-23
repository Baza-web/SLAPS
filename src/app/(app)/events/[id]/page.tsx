import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button } from "@/components/ui";
import { QrCard } from "@/components/qr-card";
import { StatusSelect } from "@/components/status-select";
import { TaskTable } from "@/components/task-table";
import { AddTaskForm } from "@/components/add-task-form";
import { updateEventStatus, deleteEvent } from "../actions";

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireSession();

  const [event, members, journalEntries] = await Promise.all([
    db.event.findFirst({
      where: { id, organizationId: session.organizationId },
      include: {
        projects: { include: { _count: { select: { tasks: true } } } },
        tasks: { include: { assignee: true }, orderBy: { createdAt: "desc" } },
      },
    }),
    db.member.findMany({ where: { organizationId: session.organizationId }, orderBy: { name: "asc" } }),
    db.journalEntry.findMany({
      where: { eventId: id, organizationId: session.organizationId },
      include: { postings: { include: { account: true } } },
      orderBy: { date: "desc" },
    }),
  ]);

  if (!event) notFound();

  // Expense accounts are debit-normal: a positive posting is money spent.
  // Income accounts are credit-normal: a positive posting is money raised.
  let totalSpent = 0;
  let totalRaised = 0;
  for (const entry of journalEntries) {
    for (const p of entry.postings) {
      const amt = Number(p.amount);
      if (p.account.type === "EXPENSE") totalSpent += amt;
      if (p.account.type === "INCOME") totalRaised += -amt;
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={event.name}
        description={`${event.eventDate.toLocaleDateString()}${event.venue ? ` · ${event.venue}` : ""}`}
        action={
          <div className="flex items-center gap-2">
            <StatusSelect
              value={event.status}
              options={[
                { value: "PLANNED", label: "Planned" },
                { value: "CONFIRMED", label: "Confirmed" },
                { value: "COMPLETED", label: "Completed" },
                { value: "CANCELLED", label: "Cancelled" },
              ]}
              onChange={updateEventStatus.bind(null, event.id)}
            />
            <form action={deleteEvent.bind(null, event.id)}>
              <Button type="submit" variant="ghost">
                Delete
              </Button>
            </form>
          </div>
        }
      />

      {event.description && <p className="text-sm text-slate-600">{event.description}</p>}

      <Card className="p-5">
        <QrCard kind="EVENT" id={event.id} label={event.name} />
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Event finances</h2>
          <Link href={`/accounts/entries/new`} className="text-sm text-brand-700">
            + New journal entry
          </Link>
        </div>
        {journalEntries.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No ledger entries tied to this event yet — link one with the &ldquo;Related event&rdquo; field when
            recording a journal entry (e.g. venue, catering, or sponsorship income).
          </p>
        ) : (
          <>
            <div className="mt-2 flex gap-6 text-sm">
              <p>
                <span className="text-slate-500">Total spent: </span>
                <span className="font-medium text-red-600">Rs. {totalSpent.toLocaleString("en-LK", { minimumFractionDigits: 2 })}</span>
              </p>
              {totalRaised > 0 && (
                <p>
                  <span className="text-slate-500">Total raised: </span>
                  <span className="font-medium text-emerald-600">
                    Rs. {totalRaised.toLocaleString("en-LK", { minimumFractionDigits: 2 })}
                  </span>
                </p>
              )}
            </div>
            <ul className="mt-3 divide-y divide-slate-100 text-sm">
              {journalEntries.map((e) => (
                <li key={e.id} className="flex items-center justify-between py-2">
                  <span className="text-slate-700">{e.description}</span>
                  <span className="text-xs text-slate-400">{e.date.toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Projects under this event</h2>
        {event.projects.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No projects linked yet — create one from{" "}
            <Link href="/projects" className="text-brand-700">
              Projects & Tasks
            </Link>{" "}
            and pick this event.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {event.projects.map((p) => (
              <li key={p.id} className="flex items-center justify-between text-sm">
                <Link href={`/projects/${p.id}`} className="font-medium text-brand-700">
                  {p.name}
                </Link>
                <Badge>{p._count.tasks} task(s)</Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Tasks planned directly for this event</h2>
        <div className="mt-3">
          <TaskTable tasks={event.tasks} members={members} />
        </div>
        <div className="mt-4">
          <AddTaskForm members={members} eventId={event.id} />
        </div>
      </Card>
    </div>
  );
}
