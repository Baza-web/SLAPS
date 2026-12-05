"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { req, str, date } from "@/lib/form";
import type { ProjectStatus, TaskStatus, TaskPriority } from "@prisma/client";

export async function createProject(formData: FormData) {
  const session = await requireSession();
  const name = req(formData.get("name"));
  if (!name) redirect("/projects?error=1");

  const eventId = str(formData.get("eventId"));
  if (eventId) {
    const event = await db.event.findFirst({ where: { id: eventId, organizationId: session.organizationId } });
    if (!event) notFound();
  }

  const project = await db.project.create({
    data: {
      name,
      description: str(formData.get("description")),
      eventId,
      startDate: date(formData.get("startDate")),
      endDate: date(formData.get("endDate")),
      organizationId: session.organizationId,
    },
  });

  revalidatePath("/projects");
  redirect(`/projects/${project.id}`);
}

export async function updateProjectStatus(projectId: string, status: ProjectStatus) {
  const session = await requireSession();
  await db.project.updateMany({
    where: { id: projectId, organizationId: session.organizationId },
    data: { status },
  });
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteProject(id: string) {
  const session = await requireSession();
  await db.project.deleteMany({ where: { id, organizationId: session.organizationId } });
  revalidatePath("/projects");
  redirect("/projects");
}

export async function createTask(formData: FormData) {
  const session = await requireSession();
  const title = req(formData.get("title"));
  if (!title) redirect("/projects?error=1");

  const projectId = str(formData.get("projectId"));
  const eventId = str(formData.get("eventId"));
  const assigneeId = str(formData.get("assigneeId"));

  const [project, event, assignee] = await Promise.all([
    projectId ? db.project.findFirst({ where: { id: projectId, organizationId: session.organizationId } }) : null,
    eventId ? db.event.findFirst({ where: { id: eventId, organizationId: session.organizationId } }) : null,
    assigneeId ? db.member.findFirst({ where: { id: assigneeId, organizationId: session.organizationId } }) : null,
  ]);
  if ((projectId && !project) || (eventId && !event) || (assigneeId && !assignee)) notFound();

  await db.task.create({
    data: {
      title,
      description: str(formData.get("description")),
      priority: (formData.get("priority") as TaskPriority) || "NORMAL",
      dueDate: date(formData.get("dueDate")),
      assigneeId,
      projectId,
      eventId,
      organizationId: session.organizationId,
    },
  });

  if (projectId) revalidatePath(`/projects/${projectId}`);
  if (eventId) revalidatePath(`/events/${eventId}`);
  revalidatePath("/tasks");
}

export async function updateTaskStatus(taskId: string, status: TaskStatus) {
  const session = await requireSession();
  const task = await db.task.findFirst({ where: { id: taskId, organizationId: session.organizationId } });
  if (!task) notFound();

  await db.task.update({ where: { id: taskId }, data: { status } });
  if (task.projectId) revalidatePath(`/projects/${task.projectId}`);
  if (task.eventId) revalidatePath(`/events/${task.eventId}`);
  revalidatePath("/tasks");
}

export async function assignTask(taskId: string, assigneeId: string) {
  const session = await requireSession();
  const task = await db.task.findFirst({ where: { id: taskId, organizationId: session.organizationId } });
  if (!task) notFound();
  if (assigneeId) {
    const assignee = await db.member.findFirst({ where: { id: assigneeId, organizationId: session.organizationId } });
    if (!assignee) notFound();
  }

  await db.task.update({
    where: { id: taskId },
    data: { assigneeId: assigneeId || null },
  });
  if (task.projectId) revalidatePath(`/projects/${task.projectId}`);
  if (task.eventId) revalidatePath(`/events/${task.eventId}`);
  revalidatePath("/tasks");
}

export async function deleteTask(taskId: string) {
  const session = await requireSession();
  const task = await db.task.findFirst({ where: { id: taskId, organizationId: session.organizationId } });
  if (!task) notFound();

  await db.task.delete({ where: { id: taskId } });
  if (task.projectId) revalidatePath(`/projects/${task.projectId}`);
  if (task.eventId) revalidatePath(`/events/${task.eventId}`);
  revalidatePath("/tasks");
}
