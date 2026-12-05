"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { req, str, date } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";

async function resolvePresidentRoleId(organizationId: string): Promise<string> {
  const presidentRole = await db.roleDefinition.findFirst({
    where: { organizationId, isPresident: true },
  });
  if (!presidentRole) notFound();
  return presidentRole.id;
}

// Starting a new president's term closes whichever AGM term is currently
// open (if any) as of the new term's start date — that's what automatically
// turns the outgoing president into the Immediate Past President everywhere
// else in the app reads CommitteeTerm.endDate, with no separate flag to
// keep in sync. Restricted to Admin/Super Admin — verify directly as
// TREASURER/COMMITTEE too, not just by checking the nav.
export async function addPresident(formData: FormData) {
  const session = await requireAdmin();

  const memberId = req(formData.get("memberId"));
  const agmNumber = Number(req(formData.get("agmNumber")));
  const startDate = date(formData.get("startDate"));
  const notes = str(formData.get("notes"));
  if (!memberId || !agmNumber || !startDate) redirect("/presidency?error=missing");

  const member = await db.member.findFirst({ where: { id: memberId, organizationId: session.organizationId } });
  if (!member) notFound();
  const roleDefinitionId = await resolvePresidentRoleId(session.organizationId);

  try {
    await db.$transaction(async (tx) => {
      await tx.committeeTerm.updateMany({
        where: { organizationId: session.organizationId, endDate: null },
        data: { endDate: startDate },
      });

      const term = await tx.committeeTerm.create({
        data: { agmNumber, startDate, notes, organizationId: session.organizationId },
      });

      await tx.committeeRole.create({
        data: { termId: term.id, memberId, roleDefinitionId, organizationId: session.organizationId },
      });
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/presidency?error=duplicate_agm");
    throw e;
  }

  revalidatePath("/presidency");
  revalidatePath("/team");
  redirect("/presidency");
}

export async function updatePresident(termId: string, formData: FormData) {
  const session = await requireAdmin();

  const roleDefinitionId = await resolvePresidentRoleId(session.organizationId);

  const term = await db.committeeTerm.findFirst({
    where: { id: termId, organizationId: session.organizationId },
    include: { roles: { where: { roleDefinitionId } } },
  });
  if (!term) notFound();

  const memberId = req(formData.get("memberId"));
  const agmNumber = Number(req(formData.get("agmNumber")));
  const startDate = date(formData.get("startDate"));
  const endDate = date(formData.get("endDate"));
  const notes = str(formData.get("notes"));
  if (!memberId || !agmNumber || !startDate) redirect(`/presidency/${termId}?error=missing`);

  const member = await db.member.findFirst({ where: { id: memberId, organizationId: session.organizationId } });
  if (!member) notFound();

  try {
    await db.$transaction(async (tx) => {
      await tx.committeeTerm.updateMany({
        where: { id: termId, organizationId: session.organizationId },
        data: { agmNumber, startDate, endDate, notes },
      });

      const currentRole = term.roles[0];
      if (currentRole && currentRole.memberId !== memberId) {
        await tx.committeeRole.delete({ where: { id: currentRole.id } });
        await tx.committeeRole.create({
          data: { termId, memberId, roleDefinitionId, organizationId: session.organizationId },
        });
      } else if (!currentRole) {
        await tx.committeeRole.create({
          data: { termId, memberId, roleDefinitionId, organizationId: session.organizationId },
        });
      }
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect(`/presidency/${termId}?error=duplicate_agm`);
    throw e;
  }

  revalidatePath("/presidency");
  revalidatePath(`/presidency/${termId}`);
  revalidatePath("/team");
  redirect("/presidency");
}

export async function deletePresident(termId: string) {
  const session = await requireAdmin();
  const roleDefinitionId = await resolvePresidentRoleId(session.organizationId);
  await db.committeeRole.deleteMany({
    where: { termId, roleDefinitionId, organizationId: session.organizationId },
  });
  revalidatePath("/presidency");
  revalidatePath("/team");
  redirect("/presidency");
}
