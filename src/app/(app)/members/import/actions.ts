"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { parseCsv } from "@/lib/csv";
import { isUniqueConstraintError } from "@/lib/db-errors";
import type { MembershipStatus } from "@prisma/client";

const STATUS_VALUES = new Set(["ACTIVE", "LAPSED", "PENDING"]);

export async function importMembers(formData: FormData) {
  const session = await requireSession();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) redirect("/members/import?error=missing_file");

  const text = await file.text();
  const rows = parseCsv(text);
  if (rows.length < 1) redirect("/members/import?error=empty_file");

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  const idx = {
    name: col("name"),
    email: col("email"),
    phone: col("phone"),
    address: col("address"),
    jobTitle: col("jobtitle"),
    tier: col("tier"),
    status: col("status"),
  };
  if (idx.name === -1) redirect("/members/import?error=missing_name_column");

  const tiers = await db.membershipTierDefinition.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { rank: "asc" },
  });
  // Every organization gets default tiers seeded (see seedHierarchyDefaults())
  // — an empty list here would mean Hierarchy's own guard against deleting
  // an in-use tier was somehow bypassed, not a user-facing case to word nicely.
  if (tiers.length === 0) redirect("/members/import?error=no_tiers");
  const tierByName = new Map(tiers.map((t) => [t.name.toLowerCase(), t]));
  const defaultTier = tiers[0];

  const existingEmails = new Set(
    (
      await db.member.findMany({
        where: { organizationId: session.organizationId, email: { not: null } },
        select: { email: true },
      })
    ).map((m) => (m.email ?? "").toLowerCase()),
  );

  let created = 0;
  const skipped: string[] = [];
  const warnings: string[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.every((c) => c.trim() === "")) continue;
    const get = (i: number) => (i >= 0 && i < row.length ? row[i].trim() : "");
    const rowLabel = `Row ${r + 1}`;

    const name = get(idx.name);
    if (!name) {
      skipped.push(`${rowLabel}: missing name`);
      continue;
    }

    const emailRaw = get(idx.email);
    const email = emailRaw ? emailRaw.toLowerCase() : null;
    if (email && existingEmails.has(email)) {
      skipped.push(`${rowLabel} (${name}): email "${emailRaw}" already in the directory, or repeated in this file`);
      continue;
    }

    const tierName = get(idx.tier);
    const tier = tierName ? tierByName.get(tierName.toLowerCase()) : undefined;
    if (tierName && !tier) {
      warnings.push(`${rowLabel} (${name}): unknown tier "${tierName}" — used "${defaultTier.name}" instead`);
    }

    const statusRaw = get(idx.status).toUpperCase();
    const status = (STATUS_VALUES.has(statusRaw) ? statusRaw : "PENDING") as MembershipStatus;

    try {
      await db.member.create({
        data: {
          name,
          email,
          phone: get(idx.phone) || null,
          address: get(idx.address) || null,
          jobTitle: get(idx.jobTitle) || null,
          tierId: (tier ?? defaultTier).id,
          status,
          organizationId: session.organizationId,
        },
      });
      created++;
      if (email) existingEmails.add(email);
    } catch (e) {
      if (isUniqueConstraintError(e)) {
        skipped.push(`${rowLabel} (${name}): email "${emailRaw}" already in the directory`);
        continue;
      }
      throw e;
    }
  }

  revalidatePath("/members");
  revalidatePath("/dashboard");

  const params = new URLSearchParams();
  params.set("created", String(created));
  params.set("skipped", String(skipped.length));
  params.set("warned", String(warnings.length));
  // Capped so a messy, very large file can't blow past URL length limits —
  // the counts above are always accurate even when the lists are truncated.
  if (skipped.length > 0) params.set("skippedList", JSON.stringify(skipped.slice(0, 20)));
  if (warnings.length > 0) params.set("warnedList", JSON.stringify(warnings.slice(0, 20)));
  redirect(`/members/import?${params.toString()}`);
}
