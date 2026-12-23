"use server";

import crypto from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession, requireAdmin } from "@/lib/auth";
import { str, req } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";
import type { MembershipStatus } from "@prisma/client";

const INVITE_DAYS = 7;

async function resolveTierId(organizationId: string, formData: FormData): Promise<string> {
  const tierId = req(formData.get("tierId"));
  const tier = await db.membershipTierDefinition.findFirst({
    where: { id: tierId, organizationId },
  });
  if (!tier) throw new Error("Invalid membership tier for this organization.");
  return tier.id;
}

export async function createMember(formData: FormData) {
  const session = await requireSession();
  const name = req(formData.get("name"));
  if (!name) redirect("/members/new?error=1");
  const tierId = await resolveTierId(session.organizationId, formData);

  let memberId: string;
  try {
    const member = await db.member.create({
      data: {
        name,
        email: str(formData.get("email")),
        phone: str(formData.get("phone")),
        address: str(formData.get("address")),
        jobTitle: str(formData.get("jobTitle")),
        photoUrl: str(formData.get("photoUrl")),
        bio: str(formData.get("bio")),
        tierId,
        status: (formData.get("status") as MembershipStatus) || "PENDING",
        organizationId: session.organizationId,
      },
    });
    memberId = member.id;
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/members/new?error=duplicate_email");
    throw e;
  }

  revalidatePath("/members");
  redirect(`/members/${memberId}`);
}

export async function updateMember(id: string, formData: FormData) {
  const session = await requireSession();
  const name = req(formData.get("name"));
  if (!name) redirect(`/members/${id}?error=1`);
  const tierId = await resolveTierId(session.organizationId, formData);

  try {
    const { count } = await db.member.updateMany({
      where: { id, organizationId: session.organizationId },
      data: {
        name,
        email: str(formData.get("email")),
        phone: str(formData.get("phone")),
        address: str(formData.get("address")),
        jobTitle: str(formData.get("jobTitle")),
        photoUrl: str(formData.get("photoUrl")),
        bio: str(formData.get("bio")),
        tierId,
        status: (formData.get("status") as MembershipStatus) || "PENDING",
      },
    });
    if (count === 0) redirect("/members");
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect(`/members/${id}?error=duplicate_email`);
    throw e;
  }

  revalidatePath("/members");
  revalidatePath(`/members/${id}`);
  redirect(`/members/${id}`);
}

export async function deleteMember(id: string) {
  const session = await requireSession();
  await db.member.deleteMany({ where: { id, organizationId: session.organizationId } });
  revalidatePath("/members");
  redirect("/members");
}

// Self-service login is a distinct, lower-trust system from staff login (see
// the MemberLogin schema comment and src/lib/member-auth.ts) — generating or
// revoking it is admin-gated, not open to every logged-in role like the rest
// of this file, since it creates or removes an actual external login.
export async function generateMemberInvite(memberId: string) {
  const session = await requireAdmin();
  const member = await db.member.findFirst({
    where: { id: memberId, organizationId: session.organizationId },
    include: { login: true },
  });
  if (!member) redirect("/members");
  if (!member.email) redirect(`/members/${memberId}?error=invite_needs_email`);
  if (member.login) redirect(`/members/${memberId}?error=invite_already_active`);

  await db.memberInvite.deleteMany({ where: { memberId, usedAt: null } });
  const token = crypto.randomBytes(32).toString("hex");
  await db.memberInvite.create({
    data: {
      token,
      memberId,
      organizationId: session.organizationId,
      expiresAt: new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  revalidatePath(`/members/${memberId}`);
  redirect(`/members/${memberId}?invite=${token}`);
}

export async function revokeMemberLogin(memberId: string) {
  const session = await requireAdmin();
  const member = await db.member.findFirst({ where: { id: memberId, organizationId: session.organizationId } });
  if (!member) redirect("/members");

  await db.memberLogin.deleteMany({ where: { memberId } });
  revalidatePath(`/members/${memberId}`);
  redirect(`/members/${memberId}?notice=login_revoked`);
}
