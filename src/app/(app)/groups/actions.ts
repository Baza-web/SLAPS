"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { req, str } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";

export async function createGroup(formData: FormData) {
  const session = await requireSession();
  const name = req(formData.get("name"));
  if (!name) redirect("/groups?error=1");

  let groupId: string;
  try {
    const group = await db.group.create({
      data: { name, description: str(formData.get("description")), organizationId: session.organizationId },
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
  const session = await requireSession();
  await db.group.deleteMany({ where: { id, organizationId: session.organizationId } });
  revalidatePath("/groups");
  redirect("/groups");
}

export async function addMemberToGroup(groupId: string, formData: FormData) {
  const session = await requireSession();
  const memberId = req(formData.get("memberId"));
  if (!memberId) redirect(`/groups/${groupId}?error=1`);

  const [group, member] = await Promise.all([
    db.group.findFirst({ where: { id: groupId, organizationId: session.organizationId } }),
    db.member.findFirst({ where: { id: memberId, organizationId: session.organizationId } }),
  ]);
  if (!group || !member) notFound();

  await db.group.update({
    where: { id: groupId },
    data: { members: { connect: { id: memberId } } },
  });

  revalidatePath(`/groups/${groupId}`);
  redirect(`/groups/${groupId}`);
}

export async function removeMemberFromGroup(groupId: string, memberId: string) {
  const session = await requireSession();
  const group = await db.group.findFirst({ where: { id: groupId, organizationId: session.organizationId } });
  if (!group) notFound();

  await db.group.update({
    where: { id: groupId },
    data: { members: { disconnect: { id: memberId } } },
  });
  revalidatePath(`/groups/${groupId}`);
  redirect(`/groups/${groupId}`);
}
