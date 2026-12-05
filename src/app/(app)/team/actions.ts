"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { req, date, str } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";
import type { CommitteeRoleType } from "@prisma/client";

export async function createTerm(formData: FormData) {
  const session = await requireSession();
  const agmNumber = Number(req(formData.get("agmNumber")));
  const startDate = date(formData.get("startDate"));
  if (!agmNumber || !startDate) redirect("/team/manage?error=1");

  try {
    await db.committeeTerm.create({
      data: {
        agmNumber,
        startDate,
        notes: str(formData.get("notes")),
        organizationId: session.organizationId,
      },
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/team/manage?error=duplicate_agm");
    throw e;
  }

  revalidatePath("/team");
  revalidatePath("/team/manage");
  redirect("/team/manage");
}

export async function closeTerm(termId: string, formData: FormData) {
  const session = await requireSession();
  const endDate = date(formData.get("endDate")) ?? new Date();
  await db.committeeTerm.updateMany({
    where: { id: termId, organizationId: session.organizationId },
    data: { endDate },
  });
  revalidatePath("/team");
  revalidatePath("/team/manage");
  redirect("/team/manage");
}

export async function assignRole(formData: FormData) {
  const session = await requireSession();
  const termId = req(formData.get("termId"));
  const memberId = req(formData.get("memberId"));
  const roleType = formData.get("roleType") as CommitteeRoleType;
  if (!termId || !memberId || !roleType) redirect("/team/manage?error=1");

  const [term, member] = await Promise.all([
    db.committeeTerm.findFirst({ where: { id: termId, organizationId: session.organizationId } }),
    db.member.findFirst({ where: { id: memberId, organizationId: session.organizationId } }),
  ]);
  if (!term || !member) notFound();

  await db.committeeRole.upsert({
    where: { termId_memberId_roleType: { termId, memberId, roleType } },
    update: {},
    create: { termId, memberId, roleType, organizationId: session.organizationId },
  });

  revalidatePath("/team");
  revalidatePath("/team/manage");
  redirect("/team/manage");
}

export async function removeRole(roleId: string) {
  const session = await requireSession();
  await db.committeeRole.deleteMany({ where: { id: roleId, organizationId: session.organizationId } });
  revalidatePath("/team");
  revalidatePath("/team/manage");
  redirect("/team/manage");
}
