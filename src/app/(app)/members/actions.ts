"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { str, req } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";
import type { MembershipTier, MembershipStatus } from "@prisma/client";

export async function createMember(formData: FormData) {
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
  const name = req(formData.get("name"));
  if (!name) redirect(`/members/${id}?error=1`);

  try {
    await db.member.update({
      where: { id },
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
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect(`/members/${id}?error=duplicate_email`);
    throw e;
  }

  revalidatePath("/members");
  revalidatePath(`/members/${id}`);
  redirect(`/members/${id}`);
}

export async function deleteMember(id: string) {
  await db.member.delete({ where: { id } });
  revalidatePath("/members");
  redirect("/members");
}
