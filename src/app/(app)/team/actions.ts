"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { req, date, str } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";
import type { CommitteeRoleType } from "@prisma/client";

export async function createTerm(formData: FormData) {
  const agmNumber = Number(req(formData.get("agmNumber")));
  const startDate = date(formData.get("startDate"));
  if (!agmNumber || !startDate) redirect("/team/manage?error=1");

  try {
    await db.committeeTerm.create({
      data: {
        agmNumber,
        startDate,
        notes: str(formData.get("notes")),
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
  const endDate = date(formData.get("endDate")) ?? new Date();
  await db.committeeTerm.update({ where: { id: termId }, data: { endDate } });
  revalidatePath("/team");
  revalidatePath("/team/manage");
  redirect("/team/manage");
}

export async function assignRole(formData: FormData) {
  const termId = req(formData.get("termId"));
  const memberId = req(formData.get("memberId"));
  const roleType = formData.get("roleType") as CommitteeRoleType;
  if (!termId || !memberId || !roleType) redirect("/team/manage?error=1");

  await db.committeeRole.upsert({
    where: { termId_memberId_roleType: { termId, memberId, roleType } },
    update: {},
    create: { termId, memberId, roleType },
  });

  revalidatePath("/team");
  revalidatePath("/team/manage");
  redirect("/team/manage");
}

export async function removeRole(roleId: string) {
  await db.committeeRole.delete({ where: { id: roleId } });
  revalidatePath("/team");
  revalidatePath("/team/manage");
  redirect("/team/manage");
}
