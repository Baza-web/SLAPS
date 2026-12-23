"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin, requireSuperAdmin } from "@/lib/auth";
import { req, str, num } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";

// Any Admin/Super Admin can set their own organization's public profile —
// these two fields are the only ones ever shown on the cross-org /federation
// directory, so this is no different in sensitivity from any other
// organization-scoped update, unlike the two actions below. requireAdmin()
// (not a hand-rolled role check) matches every other admin-only action in
// the codebase (Presidency, Hierarchy, Team/manage).
export async function updateOrgProfile(formData: FormData) {
  const session = await requireAdmin();

  const website = str(formData.get("website"));
  const foundedYearRaw = str(formData.get("foundedYear"));
  const foundedYear = foundedYearRaw ? Number(foundedYearRaw) : null;

  await db.organization.updateMany({
    where: { id: session.organizationId },
    data: { website: website || null, foundedYear },
  });

  revalidatePath("/federation");
  redirect("/federation");
}

// Federation-wide broadcast content — same requireSuperAdmin() rule as
// /platform, since this is seen by every national association, not just the
// poster's own org.
export async function postAnnouncement(formData: FormData) {
  const session = await requireSuperAdmin();
  const title = req(formData.get("title"));
  const body = req(formData.get("body"));
  if (!title || !body) redirect("/federation?error=missing");

  await db.federationAnnouncement.create({
    data: { title, body, postedById: session.userId },
  });

  revalidatePath("/federation");
  redirect("/federation");
}

export async function deleteAnnouncement(id: string) {
  await requireSuperAdmin();
  await db.federationAnnouncement.deleteMany({ where: { id } });
  revalidatePath("/federation");
  redirect("/federation");
}

export async function createCongress(formData: FormData) {
  await requireSuperAdmin();
  const number = num(formData.get("number"));
  const year = num(formData.get("year"));
  const hostCountry = req(formData.get("hostCountry"));
  const hostOrgId = str(formData.get("hostOrgId"));
  const theme = str(formData.get("theme"));
  const notes = str(formData.get("notes"));

  if (number === null || year === null || !hostCountry) redirect("/federation?error=missing");

  if (hostOrgId) {
    const org = await db.organization.findFirst({ where: { id: hostOrgId } });
    if (!org) notFound();
  }

  try {
    await db.federationCongress.create({
      data: { number, year, hostCountry, hostOrgId: hostOrgId || null, theme: theme || null, notes: notes || null },
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/federation?error=duplicate_congress");
    throw e;
  }

  revalidatePath("/federation");
  redirect("/federation");
}

export async function deleteCongress(id: string) {
  await requireSuperAdmin();
  await db.federationCongress.deleteMany({ where: { id } });
  revalidatePath("/federation");
  redirect("/federation");
}
