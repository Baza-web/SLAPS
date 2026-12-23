"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { req, str, date } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";
import type { AccountType, VoucherType } from "@prisma/client";

export async function createAccount(formData: FormData) {
  const session = await requireSession();
  const code = req(formData.get("code"));
  const name = req(formData.get("name"));
  const type = formData.get("type") as AccountType;
  if (!code || !name || !type) redirect("/accounts?error=1");

  try {
    await db.account.create({ data: { code, name, type, organizationId: session.organizationId } });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/accounts?error=duplicate_code");
    throw e;
  }
  revalidatePath("/accounts");
  redirect("/accounts");
}

export async function updateAccount(id: string, formData: FormData) {
  const session = await requireSession();
  const existing = await db.account.findFirst({ where: { id, organizationId: session.organizationId } });
  if (!existing) notFound();

  const name = req(formData.get("name"));
  const code = req(formData.get("code"));
  const type = formData.get("type") as AccountType;
  if (!name || !code || !type) redirect(`/accounts/${id}?error=missing`);

  // Code and type are only safe to change before the account has history —
  // changing either after postings exist would silently rewrite past reports.
  const postingCount = await db.posting.count({
    where: { accountId: id, organizationId: session.organizationId },
  });
  const data: { name: string; code?: string; type?: AccountType } = { name };
  if (postingCount === 0) {
    data.code = code;
    data.type = type;
  }

  try {
    await db.account.updateMany({ where: { id, organizationId: session.organizationId }, data });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect(`/accounts/${id}?error=duplicate_code`);
    throw e;
  }
  revalidatePath("/accounts");
  revalidatePath(`/accounts/${id}`);
  redirect(`/accounts/${id}`);
}

export async function deleteAccount(id: string) {
  const session = await requireSession();
  const postingCount = await db.posting.count({
    where: { accountId: id, organizationId: session.organizationId },
  });
  if (postingCount > 0) redirect("/accounts?error=has_postings");
  await db.account.deleteMany({ where: { id, organizationId: session.organizationId } });
  revalidatePath("/accounts");
  redirect("/accounts");
}

// Postings arrive as parallel arrays (accountId[], amount[]) from the dynamic
// rows in the entry form. Every entry's postings must sum to exactly zero —
// see .claude/skills/accounting/SKILL.md for the sign convention. Enforced
// here, in cents, never trusted from the client.
export async function createJournalEntry(formData: FormData) {
  const session = await requireSession();
  const entryDate = date(formData.get("date"));
  const description = req(formData.get("description"));
  const voucherType = (formData.get("voucherType") as VoucherType) || "ADJUSTMENT";
  const memberId = str(formData.get("memberId"));
  const eventId = str(formData.get("eventId"));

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

  const orgAccountCount = await db.account.count({
    where: { id: { in: accountIds }, organizationId: session.organizationId },
  });
  if (orgAccountCount !== new Set(accountIds).size) notFound();
  if (memberId) {
    const member = await db.member.findFirst({ where: { id: memberId, organizationId: session.organizationId } });
    if (!member) notFound();
  }
  if (eventId) {
    const event = await db.event.findFirst({ where: { id: eventId, organizationId: session.organizationId } });
    if (!event) notFound();
  }

  await db.$transaction(async (tx) => {
    const entry = await tx.journalEntry.create({
      data: { date: entryDate, description, voucherType, memberId, eventId, organizationId: session.organizationId },
    });

    await tx.posting.createMany({
      data: accountIds.map((accountId, i) => ({
        entryId: entry.id,
        accountId,
        amount: cents[i] / 100,
        organizationId: session.organizationId,
      })),
    });
  });

  revalidatePath("/accounts");
  revalidatePath("/accounts/entries");
  redirect("/accounts/entries");
}

export async function deleteJournalEntry(id: string) {
  const session = await requireSession();
  await db.journalEntry.deleteMany({ where: { id, organizationId: session.organizationId } });
  revalidatePath("/accounts");
  revalidatePath("/accounts/entries");
  redirect("/accounts/entries");
}

// Bank reconciliation, per .claude/skills/erp-patterns/SKILL.md §2:
// clearedAt is the date a posting actually cleared the bank, separate from
// the date it was recorded — a cheque entered today might clear next week.
// Toggled by hand against a bank statement, never inferred automatically.
export async function toggleCleared(accountId: string, postingId: string) {
  const session = await requireSession();
  const posting = await db.posting.findFirst({
    where: { id: postingId, accountId, organizationId: session.organizationId },
  });
  if (!posting) notFound();

  await db.posting.update({
    where: { id: postingId },
    data: { clearedAt: posting.clearedAt ? null : new Date() },
  });

  revalidatePath(`/accounts/${accountId}`);
}
