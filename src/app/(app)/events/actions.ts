"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { req, str, date } from "@/lib/form";
import type { EventStatus } from "@prisma/client";

export async function createEvent(formData: FormData) {
  const name = req(formData.get("name"));
  const eventDate = date(formData.get("eventDate"));
  if (!name || !eventDate) redirect("/events?error=1");

  const event = await db.event.create({
    data: {
      name,
      eventDate,
      venue: str(formData.get("venue")),
      description: str(formData.get("description")),
    },
  });

  revalidatePath("/events");
  redirect(`/events/${event.id}`);
}

export async function updateEventStatus(eventId: string, status: EventStatus) {
  await db.event.update({ where: { id: eventId }, data: { status } });
  revalidatePath("/events");
  revalidatePath(`/events/${eventId}`);
}

export async function deleteEvent(id: string) {
  await db.event.delete({ where: { id } });
  revalidatePath("/events");
  redirect("/events");
}
