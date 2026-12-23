"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { req, num } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";

function revalidateHierarchyConsumers() {
  // Role/tier names and ordering surface on every page that reads them.
  revalidatePath("/hierarchy");
  revalidatePath("/team");
  revalidatePath("/team/manage");
  revalidatePath("/presidency");
  revalidatePath("/members");
  revalidatePath("/dues");
}

export async function createRole(formData: FormData) {
  const session = await requireAdmin();
  const name = req(formData.get("name"));
  if (!name) redirect("/hierarchy?error=missing");

  const isPresident = formData.get("isPresident") === "on";
  const isBoard = formData.get("isBoard") === "on";

  try {
    await db.$transaction(async (tx) => {
      // Only one role can be "the" President at a time — Presidency and Our
      // Team both assume exactly one isPresident role per org.
      if (isPresident) {
        await tx.roleDefinition.updateMany({
          where: { organizationId: session.organizationId },
          data: { isPresident: false },
        });
      }
      const maxRank = await tx.roleDefinition.aggregate({
        where: { organizationId: session.organizationId },
        _max: { rank: true },
      });
      await tx.roleDefinition.create({
        data: {
          name,
          rank: (maxRank._max.rank ?? -1) + 1,
          isPresident,
          isBoard,
          organizationId: session.organizationId,
        },
      });
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/hierarchy?error=duplicate_role");
    throw e;
  }

  revalidateHierarchyConsumers();
  redirect("/hierarchy");
}

export async function updateRole(id: string, formData: FormData) {
  const session = await requireAdmin();
  const existing = await db.roleDefinition.findFirst({
    where: { id, organizationId: session.organizationId },
  });
  if (!existing) notFound();

  const name = req(formData.get("name"));
  if (!name) redirect("/hierarchy?error=missing");
  const isPresident = formData.get("isPresident") === "on";
  const isBoard = formData.get("isBoard") === "on";

  try {
    await db.$transaction(async (tx) => {
      if (isPresident) {
        await tx.roleDefinition.updateMany({
          where: { organizationId: session.organizationId, id: { not: id } },
          data: { isPresident: false },
        });
      }
      await tx.roleDefinition.updateMany({
        where: { id, organizationId: session.organizationId },
        data: { name, isPresident, isBoard },
      });
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/hierarchy?error=duplicate_role");
    throw e;
  }

  revalidateHierarchyConsumers();
  redirect("/hierarchy");
}

export async function deleteRole(id: string) {
  const session = await requireAdmin();
  const usageCount = await db.committeeRole.count({
    where: { roleDefinitionId: id, organizationId: session.organizationId },
  });
  if (usageCount > 0) redirect("/hierarchy?error=role_in_use");

  await db.roleDefinition.deleteMany({ where: { id, organizationId: session.organizationId } });
  revalidateHierarchyConsumers();
  redirect("/hierarchy");
}

export async function moveRole(id: string, direction: "up" | "down") {
  const session = await requireAdmin();
  const roles = await db.roleDefinition.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { rank: "asc" },
  });
  const index = roles.findIndex((r) => r.id === id);
  if (index === -1) notFound();
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= roles.length) {
    revalidateHierarchyConsumers();
    redirect("/hierarchy");
  }

  await db.$transaction([
    db.roleDefinition.update({ where: { id: roles[index].id }, data: { rank: roles[swapWith].rank } }),
    db.roleDefinition.update({ where: { id: roles[swapWith].id }, data: { rank: roles[index].rank } }),
  ]);

  revalidateHierarchyConsumers();
  redirect("/hierarchy");
}

export async function createTier(formData: FormData) {
  const session = await requireAdmin();
  const name = req(formData.get("name"));
  if (!name) redirect("/hierarchy?error=missing");

  try {
    await db.$transaction(async (tx) => {
      const maxRank = await tx.membershipTierDefinition.aggregate({
        where: { organizationId: session.organizationId },
        _max: { rank: true },
      });
      await tx.membershipTierDefinition.create({
        data: { name, rank: (maxRank._max.rank ?? -1) + 1, organizationId: session.organizationId },
      });
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/hierarchy?error=duplicate_tier");
    throw e;
  }

  revalidateHierarchyConsumers();
  redirect("/hierarchy");
}

export async function updateTier(id: string, formData: FormData) {
  const session = await requireAdmin();
  const name = req(formData.get("name"));
  if (!name) redirect("/hierarchy?error=missing");
  // Empty = no default dues price for this tier (e.g. Honorary) — Dues
  // enrollment then just asks the Treasurer to type an amount instead of
  // prefilling one.
  const defaultAnnualAmount = num(formData.get("defaultAnnualAmount"));

  try {
    await db.membershipTierDefinition.updateMany({
      where: { id, organizationId: session.organizationId },
      data: { name, defaultAnnualAmount },
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/hierarchy?error=duplicate_tier");
    throw e;
  }

  revalidateHierarchyConsumers();
  redirect("/hierarchy");
}

export async function deleteTier(id: string) {
  const session = await requireAdmin();
  const usageCount = await db.member.count({
    where: { tierId: id, organizationId: session.organizationId },
  });
  if (usageCount > 0) redirect("/hierarchy?error=tier_in_use");

  await db.membershipTierDefinition.deleteMany({ where: { id, organizationId: session.organizationId } });
  revalidateHierarchyConsumers();
  redirect("/hierarchy");
}

export async function moveTier(id: string, direction: "up" | "down") {
  const session = await requireAdmin();
  const tiers = await db.membershipTierDefinition.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { rank: "asc" },
  });
  const index = tiers.findIndex((t) => t.id === id);
  if (index === -1) notFound();
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= tiers.length) {
    revalidateHierarchyConsumers();
    redirect("/hierarchy");
  }

  await db.$transaction([
    db.membershipTierDefinition.update({ where: { id: tiers[index].id }, data: { rank: tiers[swapWith].rank } }),
    db.membershipTierDefinition.update({ where: { id: tiers[swapWith].id }, data: { rank: tiers[index].rank } }),
  ]);

  revalidateHierarchyConsumers();
  redirect("/hierarchy");
}
