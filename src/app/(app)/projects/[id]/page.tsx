import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button } from "@/components/ui";
import { QrCard } from "@/components/qr-card";
import { StatusSelect } from "@/components/status-select";
import { TaskTable } from "@/components/task-table";
import { AddTaskForm } from "@/components/add-task-form";
import { updateProjectStatus, deleteProject } from "../actions";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireSession();

  const [project, members] = await Promise.all([
    db.project.findFirst({
      where: { id, organizationId: session.organizationId },
      include: { event: true, tasks: { include: { assignee: true }, orderBy: { createdAt: "desc" } } },
    }),
    db.member.findMany({ where: { organizationId: session.organizationId }, orderBy: { name: "asc" } }),
  ]);

  if (!project) notFound();

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        description={project.description ?? undefined}
        action={
          <div className="flex items-center gap-2">
            <StatusSelect
              value={project.status}
              options={[
                { value: "PLANNING", label: "Planning" },
                { value: "ACTIVE", label: "Active" },
                { value: "ON_HOLD", label: "On hold" },
                { value: "COMPLETED", label: "Completed" },
              ]}
              onChange={updateProjectStatus.bind(null, project.id)}
            />
            <form action={deleteProject.bind(null, project.id)}>
              <Button type="submit" variant="ghost">
                Delete
              </Button>
            </form>
          </div>
        }
      />

      {project.event && (
        <Badge tone="blue">Part of event: {project.event.name}</Badge>
      )}

      <Card className="p-5">
        <QrCard kind="PROJECT" id={project.id} label={project.name} />
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Tasks</h2>
        <div className="mt-3">
          <TaskTable tasks={project.tasks} members={members} />
        </div>
        <div className="mt-4">
          <AddTaskForm members={members} projectId={project.id} />
        </div>
      </Card>
    </div>
  );
}
