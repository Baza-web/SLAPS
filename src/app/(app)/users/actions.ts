"use server";

import crypto from "crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin, requireSession, hashPassword, verifyPassword } from "@/lib/auth";
import { str, req } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";
import type { UserRole } from "@prisma/client";

const ASSIGNABLE_BY_ADMIN: UserRole[] = ["ADMIN", "TREASURER", "COMMITTEE"];
const ASSIGNABLE_BY_SUPER_ADMIN: UserRole[] = ["SUPER_ADMIN", "ADMIN", "TREASURER", "COMMITTEE"];

// Only a Super Admin can grant SUPER_ADMIN — an org Admin managing their own
// staff can only hand out organization-scoped roles, never the platform-wide
// one. Re-validated here regardless of what the submitted form claims.
function clampRole(requestedBy: UserRole, requested: string): UserRole {
  const allowed = requestedBy === "SUPER_ADMIN" ? ASSIGNABLE_BY_SUPER_ADMIN : ASSIGNABLE_BY_ADMIN;
  return (allowed as string[]).includes(requested) ? (requested as UserRole) : "COMMITTEE";
}

function generateTempPassword(): string {
  return crypto.randomBytes(9).toString("base64url");
}

// An org needs at least one ADMIN or SUPER_ADMIN able to manage it — removing
// or demoting the last one would lock everyone out of this page for good.
async function isLastOrgAdmin(organizationId: string, excludingUserId: string): Promise<boolean> {
  const count = await db.user.count({
    where: { organizationId, role: { in: ["ADMIN", "SUPER_ADMIN"] }, id: { not: excludingUserId } },
  });
  return count === 0;
}

function revalidateUsersConsumers() {
  revalidatePath("/users");
}

export async function createStaffAccount(formData: FormData) {
  const session = await requireAdmin();
  const name = req(formData.get("name"));
  const email = req(formData.get("email")).toLowerCase();
  if (!name || !email) redirect("/users?error=missing");

  const role = clampRole(session.role, req(formData.get("role")));
  const tempPassword = generateTempPassword();
  const passwordHash = await hashPassword(tempPassword);

  try {
    await db.user.create({
      data: { name, email, role, passwordHash, organizationId: session.organizationId },
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/users?error=duplicate_email");
    throw e;
  }

  revalidateUsersConsumers();
  redirect(`/users?tempPassword=${encodeURIComponent(tempPassword)}&forEmail=${encodeURIComponent(email)}`);
}

export async function resetStaffPassword(userId: string) {
  const session = await requireAdmin();
  const target = await db.user.findFirst({ where: { id: userId, organizationId: session.organizationId } });
  if (!target) redirect("/users");

  const tempPassword = generateTempPassword();
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(tempPassword) } });

  revalidateUsersConsumers();
  redirect(`/users?tempPassword=${encodeURIComponent(tempPassword)}&forEmail=${encodeURIComponent(target.email)}`);
}

function isAdminTier(role: UserRole): boolean {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

export async function changeStaffRole(userId: string, formData: FormData) {
  const session = await requireAdmin();
  const target = await db.user.findFirst({ where: { id: userId, organizationId: session.organizationId } });
  if (!target) redirect("/users");

  const role = clampRole(session.role, req(formData.get("role")));
  const isDemotionFromAdmin = isAdminTier(target.role) && !isAdminTier(role);
  if (isDemotionFromAdmin && (await isLastOrgAdmin(session.organizationId, userId))) {
    redirect("/users?error=last_admin");
  }

  await db.user.update({ where: { id: userId }, data: { role } });
  revalidateUsersConsumers();
  redirect("/users");
}

export async function removeStaffAccount(userId: string) {
  const session = await requireAdmin();
  if (userId === session.userId) redirect("/users?error=cant_remove_self");

  const target = await db.user.findFirst({ where: { id: userId, organizationId: session.organizationId } });
  if (!target) redirect("/users");

  if (isAdminTier(target.role) && (await isLastOrgAdmin(session.organizationId, userId))) {
    redirect("/users?error=last_admin");
  }

  await db.user.delete({ where: { id: userId } });
  revalidateUsersConsumers();
  redirect("/users");
}

// Self-service, for the logged-in user's own account — open to every role,
// unlike the rest of this file, since anyone should be able to change their
// own password once they're in (e.g. after an Admin resets it for them).
export async function changeMyPassword(formData: FormData) {
  const session = await requireSession();
  const currentPassword = str(formData.get("currentPassword")) ?? "";
  const newPassword = str(formData.get("newPassword")) ?? "";
  const confirm = str(formData.get("confirm")) ?? "";

  if (newPassword.length < 8) redirect("/account?error=too_short");
  if (newPassword !== confirm) redirect("/account?error=mismatch");

  const user = await db.user.findUnique({ where: { id: session.userId } });
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    redirect("/account?error=wrong_current");
  }

  await db.user.update({ where: { id: session.userId }, data: { passwordHash: await hashPassword(newPassword) } });
  redirect("/account?notice=password_changed");
}
