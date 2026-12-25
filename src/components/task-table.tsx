import { fmtDate } from "@/lib/dates";
import { StatusSelect } from "@/components/status-select";
import { AssigneeSelect } from "@/components/assignee-select";
import { Badge, Button } from "@/components/ui";
import { updateTaskStatus, assignTask, deleteTask } from "@/app/(app)/projects/actions";
import type { Task, Member } from "@prisma/client";

const PRIORITY_TONE = { LOW: "slate", NORMAL: "blue", HIGH: "red" } as const;

export function TaskTable({
  tasks,
  members,
  showContext = false,
}: {
  tasks: (Task & { assignee: Member | null; project?: { id: string; name: string } | null; event?: { id: string; name: string } | null })[];
  members: Member[];
  showContext?: boolean;
}) {
  if (tasks.length === 0) {
    return <p className="py-6 text-center text-sm text-slate-500">No tasks.</p>;
  }

  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
        <tr>
          <th className="py-2 pr-3">Task</th>
          {showContext && <th className="py-2 pr-3">Context</th>}
          <th className="py-2 pr-3">Priority</th>
          <th className="py-2 pr-3">Assignee</th>
          <th className="py-2 pr-3">Status</th>
          <th className="py-2 pr-3" />
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {tasks.map((t) => (
          <tr key={t.id}>
            <td className="py-2 pr-3">
              <p className="font-medium text-slate-800">{t.title}</p>
              {t.dueDate && (
                <p
                  className={`text-xs ${
                    t.status !== "DONE" && t.dueDate < new Date() ? "font-medium text-red-600" : "text-slate-400"
                  }`}
                >
                  {t.status !== "DONE" && t.dueDate < new Date() ? "Overdue — " : ""}Due {fmtDate(t.dueDate)}
                </p>
              )}
            </td>
            {showContext && (
              <td className="py-2 pr-3 text-xs text-slate-500">
                {t.project?.name ?? t.event?.name ?? "—"}
              </td>
            )}
            <td className="py-2 pr-3">
              <Badge tone={PRIORITY_TONE[t.priority]}>{t.priority}</Badge>
            </td>
            <td className="py-2 pr-3">
              <AssigneeSelect
                value={t.assigneeId ?? ""}
                members={members}
                onChange={assignTask.bind(null, t.id)}
              />
            </td>
            <td className="py-2 pr-3">
              <StatusSelect
                value={t.status}
                options={[
                  { value: "TODO", label: "To do" },
                  { value: "IN_PROGRESS", label: "In progress" },
                  { value: "DONE", label: "Done" },
                ]}
                onChange={updateTaskStatus.bind(null, t.id)}
              />
            </td>
            <td className="py-2 pr-3 text-right">
              <form action={deleteTask.bind(null, t.id)}>
                <Button type="submit" variant="ghost">
                  Delete
                </Button>
              </form>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
