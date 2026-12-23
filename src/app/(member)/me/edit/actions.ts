"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireMemberSession } from "@/lib/member-auth";
import { str } from "@/lib/form";

// Deliberately narrow: a member can update their own contact details, but
// never their own name, email, tier, or status — those stay staff-controlled
// (tier/status drive dues pricing and the directory; email is the self-service
// login identifier's source and changing it here could silently detach a
// member from their own MemberLogin).
export async function updateOwnProfile(formData: FormData) {
  const session = await requireMemberSession();

  await db.member.updateMany({
    where: { id: session.memberId, organizationId: session.organizationId },
    data: {
      phone: str(formData.get("phone")),
      address: str(formData.get("address")),
      jobTitle: str(formData.get("jobTitle")),
      photoUrl: str(formData.get("photoUrl")),
      bio: str(formData.get("bio")),
    },
  });

  revalidatePath("/me");
  revalidatePath("/me/edit");
  redirect("/me");
}
