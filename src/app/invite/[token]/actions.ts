"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { createMemberSession } from "@/lib/member-auth";
import { isUniqueConstraintError } from "@/lib/db-errors";

export async function acceptInvite(token: string, formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (password.length < 8) redirect(`/invite/${token}?error=too_short`);
  if (password !== confirm) redirect(`/invite/${token}?error=mismatch`);

  const invite = await db.memberInvite.findUnique({ where: { token }, include: { member: true } });
  if (!invite || invite.usedAt || invite.expiresAt < new Date()) {
    redirect(`/invite/${token}?error=invalid`);
  }
  if (!invite.member.email) redirect(`/invite/${token}?error=invalid`);

  const passwordHash = await hashPassword(password);

  try {
    await db.$transaction(async (tx) => {
      await tx.memberLogin.create({
        data: {
          memberId: invite.memberId,
          email: invite.member.email!.toLowerCase(),
          passwordHash,
          organizationId: invite.organizationId,
        },
      });
      await tx.memberInvite.update({ where: { id: invite.id }, data: { usedAt: new Date() } });
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect(`/invite/${token}?error=email_taken`);
    throw e;
  }

  await createMemberSession({
    memberId: invite.memberId,
    organizationId: invite.organizationId,
    name: invite.member.name,
  });

  redirect("/me");
}
