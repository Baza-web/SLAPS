"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { str, req } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";
import type { MembershipTier, MembershipStatus } from "@prisma/client";

export async function createMember(formData: FormData) {
  const session = await requireSession();
  const name = req(formData.get("name"));
  if (!name) redirect("/members/new?error=1");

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
        tier: (formData.get("tier") as MembershipTier) || "ASSOCIATE",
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
        tier: (formData.get("tier") as MembershipTier) || "ASSOCIATE",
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
