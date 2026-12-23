import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, inputClass, Button } from "@/components/ui";
import { TaskTable } from "@/components/task-table";
import type { TaskStatus } from "@prisma/client";

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: "TODO", label: "To do" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "DONE", label: "Done" },
];

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; assignee?: string }>;
}) {
  const { status, assignee } = await searchParams;
  const session = await requireSession();

  const [tasks, members, totalCount] = await Promise.all([
    db.task.findMany({
      where: {
        organizationId: session.organizationId,
        ...(status && { status: status as TaskStatus }),
        ...(assignee && { assigneeId: assignee === "unassigned" ? null : assignee }),
      },
      orderBy: { createdAt: "desc" },
      include: { assignee: true, project: true, event: true },
    }),
    db.member.findMany({ where: { organizationId: session.organizationId }, orderBy: { name: "asc" } }),
    db.task.count({ where: { organizationId: session.organizationId } }),
  ]);

  const filtered = Boolean(status || assignee);

  return (
    <div className="space-y-6">
      <PageHeader
        title="All tasks"
        description={
          filtered
            ? `${tasks.length} of ${totalCount} task${totalCount === 1 ? "" : "s"} match`
            : "Every task across all projects and events, in one place."
        }
        action={
          <Link href="/projects" className="text-sm font-medium text-brand-700">
            Go to Projects →
          </Link>
        }
      />

      {totalCount > 0 && (
        <form className="flex flex-wrap items-end gap-3">
          <label className="block text-sm font-medium text-slate-700">
            Status
            <select name="status" defaultValue={status ?? ""} className={inputClass}>
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Assignee
            <select name="assignee" defaultValue={assignee ?? ""} className={inputClass}>
              <option value="">Anyone</option>
              <option value="unassigned">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="secondary">
            Filter
          </Button>
          {filtered && (
            <Link href="/tasks" className="text-sm text-slate-500 hover:text-slate-800">
              Clear
            </Link>
          )}
        </form>
      )}

      <Card className="p-5">
        {tasks.length === 0 && filtered ? (
          <p className="py-6 text-center text-sm text-slate-500">No tasks match.</p>
        ) : (
          <TaskTable tasks={tasks} members={members} showContext />
        )}
      </Card>
    </div>
  );
}
