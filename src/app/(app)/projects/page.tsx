import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { createProject } from "./actions";
import type { ProjectStatus } from "@prisma/client";

const STATUS_TONE = { PLANNING: "slate", ACTIVE: "green", ON_HOLD: "amber", COMPLETED: "blue" } as const;
const STATUS_OPTIONS: ProjectStatus[] = ["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"];

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const session = await requireSession();
  const [projects, totalCount, events] = await Promise.all([
    db.project.findMany({
      where: {
        organizationId: session.organizationId,
        ...(status && { status: status as ProjectStatus }),
      },
      orderBy: { createdAt: "desc" },
      include: { event: true, _count: { select: { tasks: true } } },
    }),
    db.project.count({ where: { organizationId: session.organizationId } }),
    db.event.findMany({ where: { organizationId: session.organizationId }, orderBy: { eventDate: "desc" } }),
  ]);

  const filtered = Boolean(status);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects & Tasks"
        description={
          filtered
            ? `${projects.length} of ${totalCount} project${totalCount === 1 ? "" : "s"} match`
            : "Plan work and assign it to members."
        }
        action={
          <Link href="/tasks" className="text-sm font-medium text-brand-700">
            View all tasks →
          </Link>
        }
      />

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">New project</h2>
        <form action={createProject} className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Project name">
            <input name="name" required className={inputClass} />
          </Field>
          <Field label="Linked event (optional)">
            <select name="eventId" className={inputClass} defaultValue="">
              <option value="">None</option>
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Start date">
            <input type="date" name="startDate" className={inputClass} />
          </Field>
          <Field label="End date">
            <input type="date" name="endDate" className={inputClass} />
          </Field>
          <div className="sm:col-span-2 lg:col-span-4">
            <Field label="Description">
              <input name="description" className={inputClass} />
            </Field>
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="submit">+ Create project</Button>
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
                  {s.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="secondary">
            Filter
          </Button>
          {filtered && (
            <Link href="/projects" className="text-sm text-slate-500 hover:text-slate-800">
              Clear
            </Link>
          )}
        </form>
      )}

      {projects.length === 0 ? (
        <EmptyState title={filtered ? "No projects match" : "No projects yet"} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <Link key={p.id} href={`/projects/${p.id}`}>
              <Card className="p-5 transition-shadow hover:shadow-md">
                <div className="flex items-start justify-between">
                  <p className="font-medium text-slate-900">{p.name}</p>
                  <Badge tone={STATUS_TONE[p.status]}>{p.status.replace(/_/g, " ")}</Badge>
                </div>
                {p.description && <p className="mt-1 text-sm text-slate-500">{p.description}</p>}
                {p.event && <Badge tone="blue">{p.event.name}</Badge>}
                <p className="mt-3 text-xs text-slate-400">{p._count.tasks} task(s)</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
