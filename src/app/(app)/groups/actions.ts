"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { req, str } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";

export async function createGroup(formData: FormData) {
  const name = req(formData.get("name"));
  if (!name) redirect("/groups?error=1");

  let groupId: string;
  try {
    const group = await db.group.create({
      data: { name, description: str(formData.get("description")) },
    });
    groupId = group.id;
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/groups?error=duplicate_name");
    throw e;
  }

  revalidatePath("/groups");
  redirect(`/groups/${groupId}`);
}

export async function deleteGroup(id: string) {
  await db.group.delete({ where: { id } });
  revalidatePath("/groups");
  redirect("/groups");
}

export async function addMemberToGroup(groupId: string, formData: FormData) {
  const memberId = req(formData.get("memberId"));
  if (!memberId) redirect(`/groups/${groupId}?error=1`);

  await db.group.update({
    where: { id: groupId },
    data: { members: { connect: { id: memberId } } },
  });

  revalidatePath(`/groups/${groupId}`);
  redirect(`/groups/${groupId}`);
}

export async function removeMemberFromGroup(groupId: string, memberId: string) {
  await db.group.update({
    where: { id: groupId },
    data: { members: { disconnect: { id: memberId } } },
  });
  revalidatePath(`/groups/${groupId}`);
  redirect(`/groups/${groupId}`);
}
