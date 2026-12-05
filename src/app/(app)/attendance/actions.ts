"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession, requireAdmin } from "@/lib/auth";
import { req, str, num, date } from "@/lib/form";
import { distanceMeters } from "@/lib/geo";
import { isUniqueConstraintError } from "@/lib/db-errors";

// Branches (the geofenced venues) and Meetings are set up by an Admin —
// checking in is open to anyone logged in, since it's commonly done from a
// shared device at the door rather than each member's own login.

export async function createBranch(formData: FormData) {
  const session = await requireAdmin();
  const name = req(formData.get("name"));
  const address = str(formData.get("address"));
  const latitude = num(formData.get("latitude"));
  const longitude = num(formData.get("longitude"));
  const radiusMeters = num(formData.get("radiusMeters")) ?? 150;
  if (!name || latitude === null || longitude === null) {
    redirect("/attendance/branches?error=missing");
  }

  try {
    await db.branch.create({
      data: { name, address, latitude, longitude, radiusMeters, organizationId: session.organizationId },
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/attendance/branches?error=duplicate");
    throw e;
  }
  revalidatePath("/attendance/branches");
  redirect("/attendance/branches");
}

export async function deleteBranch(id: string) {
  const session = await requireAdmin();
  const meetingCount = await db.meeting.count({ where: { branchId: id, organizationId: session.organizationId } });
  if (meetingCount > 0) redirect("/attendance/branches?error=has_meetings");
  await db.branch.deleteMany({ where: { id, organizationId: session.organizationId } });
  revalidatePath("/attendance/branches");
  redirect("/attendance/branches");
}

export async function createMeeting(formData: FormData) {
  const session = await requireAdmin();
  const title = req(formData.get("title"));
  const branchId = req(formData.get("branchId"));
  const startsAt = date(formData.get("startsAt"));
  const notes = str(formData.get("notes"));
  if (!title || !branchId || !startsAt) redirect("/attendance?error=missing");

  const branch = await db.branch.findFirst({ where: { id: branchId, organizationId: session.organizationId } });
  if (!branch) notFound();

  const meeting = await db.meeting.create({
    data: { title, branchId, startsAt, notes, organizationId: session.organizationId },
  });

  revalidatePath("/attendance");
  redirect(`/attendance/${meeting.id}`);
}

export async function deleteMeeting(id: string) {
  const session = await requireAdmin();
  await db.meeting.deleteMany({ where: { id, organizationId: session.organizationId } });
  revalidatePath("/attendance");
  redirect("/attendance");
}

// The one action open to any logged-in user, not just Admin — see the
// module comment above. Distance is recomputed here from the raw
// latitude/longitude the browser reported; the client never gets to
// assert "I'm within range" on its own.
export async function checkIn(meetingId: string, formData: FormData) {
  const session = await requireSession();
  const memberId = req(formData.get("memberId"));
  const latitude = num(formData.get("latitude"));
  const longitude = num(formData.get("longitude"));

  if (!memberId || latitude === null || longitude === null) {
    redirect(`/attendance/${meetingId}?error=missing`);
  }

  const meeting = await db.meeting.findFirst({
    where: { id: meetingId, organizationId: session.organizationId },
    include: { branch: true },
  });
  if (!meeting) notFound();

  const member = await db.member.findFirst({ where: { id: memberId, organizationId: session.organizationId } });
  if (!member) notFound();

  const distance = distanceMeters(latitude, longitude, meeting.branch.latitude, meeting.branch.longitude);
  if (distance > meeting.branch.radiusMeters) {
    redirect(`/attendance/${meetingId}?error=too_far&distance=${Math.round(distance)}`);
  }

  try {
    await db.attendanceCheckIn.create({
      data: {
        meetingId,
        memberId,
        latitude,
        longitude,
        distanceMeters: distance,
        organizationId: session.organizationId,
      },
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect(`/attendance/${meetingId}?error=already_checked_in`);
    throw e;
  }

  revalidatePath(`/attendance/${meetingId}`);
  redirect(`/attendance/${meetingId}?checkedIn=1`);
}
