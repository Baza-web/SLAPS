"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { req, str, date } from "@/lib/form";
import type { ProjectStatus, TaskStatus, TaskPriority } from "@prisma/client";

export async function createProject(formData: FormData) {
  const name = req(formData.get("name"));
  if (!name) redirect("/projects?error=1");

  const project = await db.project.create({
    data: {
      name,
      description: str(formData.get("description")),
      eventId: str(formData.get("eventId")),
      startDate: date(formData.get("startDate")),
      endDate: date(formData.get("endDate")),
    },
  });

  revalidatePath("/projects");
  redirect(`/projects/${project.id}`);
}

export async function updateProjectStatus(projectId: string, status: ProjectStatus) {
  await db.project.update({ where: { id: projectId }, data: { status } });
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteProject(id: string) {
  await db.project.delete({ where: { id } });
  revalidatePath("/projects");
  redirect("/projects");
}

export async function createTask(formData: FormData) {
  const title = req(formData.get("title"));
  if (!title) redirect("/projects?error=1");

  const projectId = str(formData.get("projectId"));
  const eventId = str(formData.get("eventId"));

  await db.task.create({
    data: {
      title,
      description: str(formData.get("description")),
      priority: (formData.get("priority") as TaskPriority) || "NORMAL",
      dueDate: date(formData.get("dueDate")),
      assigneeId: str(formData.get("assigneeId")),
      projectId,
      eventId,
    },
  });

  if (projectId) revalidatePath(`/projects/${projectId}`);
  if (eventId) revalidatePath(`/events/${eventId}`);
  revalidatePath("/tasks");
}

export async function updateTaskStatus(taskId: string, status: TaskStatus) {
  const task = await db.task.update({ where: { id: taskId }, data: { status } });
  if (task.projectId) revalidatePath(`/projects/${task.projectId}`);
  if (task.eventId) revalidatePath(`/events/${task.eventId}`);
  revalidatePath("/tasks");
}

export async function assignTask(taskId: string, assigneeId: string) {
  const task = await db.task.update({
    where: { id: taskId },
    data: { assigneeId: assigneeId || null },
  });
  if (task.projectId) revalidatePath(`/projects/${task.projectId}`);
  if (task.eventId) revalidatePath(`/events/${task.eventId}`);
  revalidatePath("/tasks");
}

export async function deleteTask(taskId: string) {
  const task = await db.task.delete({ where: { id: taskId } });
  if (task.projectId) revalidatePath(`/projects/${task.projectId}`);
  if (task.eventId) revalidatePath(`/events/${task.eventId}`);
  revalidatePath("/tasks");
}
