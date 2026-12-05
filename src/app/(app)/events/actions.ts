"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { req, str, date } from "@/lib/form";
import type { EventStatus } from "@prisma/client";

export async function createEvent(formData: FormData) {
  const session = await requireSession();
  const name = req(formData.get("name"));
  const eventDate = date(formData.get("eventDate"));
  if (!name || !eventDate) redirect("/events?error=1");

  const event = await db.event.create({
    data: {
      name,
      eventDate,
      venue: str(formData.get("venue")),
      description: str(formData.get("description")),
      organizationId: session.organizationId,
    },
  });

  revalidatePath("/events");
  redirect(`/events/${event.id}`);
}

export async function updateEventStatus(eventId: string, status: EventStatus) {
  const session = await requireSession();
  await db.event.updateMany({ where: { id: eventId, organizationId: session.organizationId }, data: { status } });
  revalidatePath("/events");
  revalidatePath(`/events/${eventId}`);
}

export async function deleteEvent(id: string) {
  const session = await requireSession();
  await db.event.deleteMany({ where: { id, organizationId: session.organizationId } });
  revalidatePath("/events");
  redirect("/events");
}
