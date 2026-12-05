"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { req, str, date } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";
import type { AccountType, VoucherType } from "@prisma/client";

export async function createAccount(formData: FormData) {
  const code = req(formData.get("code"));
  const name = req(formData.get("name"));
  const type = formData.get("type") as AccountType;
  if (!code || !name || !type) redirect("/accounts?error=1");

  try {
    await db.account.create({ data: { code, name, type } });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/accounts?error=duplicate_code");
    throw e;
  }
  revalidatePath("/accounts");
  redirect("/accounts");
}

export async function deleteAccount(id: string) {
  await db.account.delete({ where: { id } });
  revalidatePath("/accounts");
  redirect("/accounts");
}

// Postings arrive as parallel arrays (accountId[], amount[]) from the dynamic
// rows in the entry form. Every entry's postings must sum to exactly zero —
// see .claude/skills/accounting/SKILL.md for the sign convention. Enforced
// here, in cents, never trusted from the client.
export async function createJournalEntry(formData: FormData) {
  const entryDate = date(formData.get("date"));
  const description = req(formData.get("description"));
  const voucherType = (formData.get("voucherType") as VoucherType) || "ADJUSTMENT";
  const memberId = str(formData.get("memberId"));

  const accountIds = formData.getAll("accountId").map(String);
  const amounts = formData.getAll("amount").map(String);

  if (!entryDate || !description || accountIds.length < 2) {
    redirect("/accounts/entries/new?error=missing");
  }

  const cents = amounts.map((a) => Math.round(Number(a) * 100));
  if (cents.some((c) => !Number.isFinite(c) || c === 0)) {
    redirect("/accounts/entries/new?error=invalid_amount");
  }

  const totalCents = cents.reduce((sum, c) => sum + c, 0);
  if (totalCents !== 0) {
    redirect("/accounts/entries/new?error=unbalanced");
  }

  await db.$transaction(async (tx) => {
    const entry = await tx.journalEntry.create({
      data: { date: entryDate, description, voucherType, memberId },
    });

    await tx.posting.createMany({
      data: accountIds.map((accountId, i) => ({
        entryId: entry.id,
        accountId,
        amount: cents[i] / 100,
      })),
    });
  });

  revalidatePath("/accounts");
  revalidatePath("/accounts/entries");
  redirect("/accounts/entries");
}

export async function deleteJournalEntry(id: string) {
  await db.journalEntry.delete({ where: { id } });
  revalidatePath("/accounts");
  revalidatePath("/accounts/entries");
  redirect("/accounts/entries");
}
