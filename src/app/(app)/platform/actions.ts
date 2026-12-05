"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSuperAdmin, hashPassword } from "@/lib/auth";
import { req, str } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";
import { seedHierarchyDefaults } from "@/lib/hierarchy";

// This is the one place in the app allowed to create an Organization and a
// User outside the caller's own organizationId — see requireSuperAdmin()
// and the UserRole enum comment in schema.prisma for why that's safe here
// specifically (onboarding a new ASA sister association) and nowhere else.
export async function createOrganization(formData: FormData) {
  await requireSuperAdmin();

  const orgName = req(formData.get("orgName"));
  const orgSlug = req(formData.get("orgSlug")).toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const country = str(formData.get("country"));
  const adminName = req(formData.get("adminName"));
  const adminEmail = req(formData.get("adminEmail")).toLowerCase();
  const adminPassword = req(formData.get("adminPassword"));

  if (!orgName || !orgSlug || !adminName || !adminEmail || !adminPassword) {
    redirect("/platform?error=missing");
  }
  if (adminPassword.length < 8) {
    redirect("/platform?error=weak_password");
  }

  try {
    await db.$transaction(async (tx) => {
      const org = await tx.organization.create({ data: { name: orgName, slug: orgSlug, country } });
      await seedHierarchyDefaults(tx, org.id);
      await tx.user.create({
        data: {
          email: adminEmail,
          name: adminName,
          passwordHash: await hashPassword(adminPassword),
          role: "ADMIN",
          organizationId: org.id,
        },
      });
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/platform?error=duplicate");
    throw e;
  }

  revalidatePath("/platform");
  redirect("/platform");
}
