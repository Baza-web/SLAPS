import { Field, Button, inputClass } from "@/components/ui";
import { createTask } from "@/app/(app)/projects/actions";
import type { Member } from "@prisma/client";

export function AddTaskForm({
  members,
  projectId,
  eventId,
}: {
  members: Member[];
  projectId?: string;
  eventId?: string;
}) {
  return (
    <form action={createTask} className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
      {projectId && <input type="hidden" name="projectId" value={projectId} />}
      {eventId && <input type="hidden" name="eventId" value={eventId} />}
      <Field label="New task">
        <input name="title" required placeholder="Task title" className={inputClass} />
      </Field>
      <Field label="Assignee">
        <select name="assigneeId" className={inputClass}>
          <option value="">Unassigned</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Priority">
        <select name="priority" defaultValue="NORMAL" className={inputClass}>
          <option value="LOW">Low</option>
          <option value="NORMAL">Normal</option>
          <option value="HIGH">High</option>
        </select>
      </Field>
      <Field label="Due date">
        <input type="date" name="dueDate" className={inputClass} />
      </Field>
      <Button type="submit">+ Add task</Button>
    </form>
  );
}
