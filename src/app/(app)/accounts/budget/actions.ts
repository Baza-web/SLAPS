"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { req, num } from "@/lib/form";

export async function setBudget(formData: FormData) {
  const session = await requireSession();
  const accountId = req(formData.get("accountId"));
  const fiscalYear = num(formData.get("fiscalYear"));
  const amount = num(formData.get("amount"));
  if (!accountId || fiscalYear === null || amount === null) {
    redirect(`/accounts/budget?error=missing&year=${fiscalYear ?? ""}`);
  }

  const account = await db.account.findFirst({
    where: { id: accountId, organizationId: session.organizationId, type: { in: ["INCOME", "EXPENSE"] } },
  });
  if (!account) notFound();

  await db.budget.upsert({
    where: { organizationId_accountId_fiscalYear: { organizationId: session.organizationId, accountId, fiscalYear } },
    create: { organizationId: session.organizationId, accountId, fiscalYear, amount },
    update: { amount },
  });

  revalidatePath("/accounts/budget");
  redirect(`/accounts/budget?year=${fiscalYear}`);
}

export async function deleteBudget(id: string) {
  const session = await requireSession();
  const existing = await db.budget.findFirst({ where: { id, organizationId: session.organizationId } });
  if (!existing) notFound();

  await db.budget.delete({ where: { id } });
  revalidatePath("/accounts/budget");
  redirect(`/accounts/budget?year=${existing.fiscalYear}`);
}
