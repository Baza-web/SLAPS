import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card } from "@/components/ui";
import { TaskTable } from "@/components/task-table";

export default async function TasksPage() {
  const session = await requireSession();
  const [tasks, members] = await Promise.all([
    db.task.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { createdAt: "desc" },
      include: { assignee: true, project: true, event: true },
    }),
    db.member.findMany({ where: { organizationId: session.organizationId }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="All tasks"
        description="Every task across all projects and events, in one place."
        action={
          <Link href="/projects" className="text-sm font-medium text-brand-700">
            Go to Projects →
          </Link>
        }
      />
      <Card className="p-5">
        <TaskTable tasks={tasks} members={members} showContext />
      </Card>
    </div>
  );
}
